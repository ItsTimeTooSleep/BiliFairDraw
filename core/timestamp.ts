import {
  MessageImprint,
  SignedData,
  TimeStampReq,
  TimeStampResp,
  TSTInfo,
} from 'pkijs'
import { sha256 } from '@noble/hashes/sha256'
import { bytesToHex } from '@noble/hashes/utils'

// Exact SHA-256 pin of https://www.freetsa.org/files/tsa.crt (2026–2040).
// A renewal needs an explicit trust update. Retain old pins for offline proofs.
const signerPin =
  '32e841a95cc1164101ffde41298ef2fc75c1c4372ef095e88a6bbd47dfb191fc'
export async function stampTime(
  data: Uint8Array<ArrayBuffer>,
  response: string,
) {
  if (response.length > 32768) throw Error('timestamp')
  const raw = Uint8Array.from(atob(response), (c) => c.charCodeAt(0))
  const reply = TimeStampResp.fromBER(raw)
  const token = reply.timeStampToken
  if (
    ![0, 1].includes(reply.status.status) ||
    !token ||
    token.contentType !== '1.2.840.113549.1.7.2'
  )
    throw Error('timestamp')
  const cms = new SignedData({ schema: token.content })
  const info = cms.encapContentInfo
  if (
    cms.signerInfos.length !== 1 ||
    info.eContentType !== '1.2.840.113549.1.9.16.1.4' ||
    !info.eContent
  )
    throw Error('timestamp')
  const tst = TSTInfo.fromBER(info.eContent.getValue())
  if (
    tst.version !== 1 ||
    tst.messageImprint.hashAlgorithm.algorithmId !== '2.16.840.1.101.3.4.2.1'
  )
    throw Error('timestamp')
  // PKI.js verifies both the signed CMS content and the RFC 3161 message imprint.
  const verified = await cms.verify({
    signer: 0,
    // A view can share its backing buffer with unrelated bytes.
    data: new Uint8Array(data).buffer,
    extendedMode: true,
  })
  const cert = verified.signerCertificate
  const date = tst.genTime
  if (
    !verified.signatureVerified ||
    !cert ||
    bytesToHex(sha256(new Uint8Array(cert.toSchema().toBER(false)))) !==
      signerPin ||
    !(date >= cert.notBefore.value && date <= cert.notAfter.value)
  )
    throw Error('timestamp')
  return Math.ceil(date.getTime() / 1000)
}

let nextRequest = 0
export async function requestStamp(data: Uint8Array<ArrayBuffer>) {
  const messageImprint = await MessageImprint.create('SHA-256', data)
  const request = new TimeStampReq({
    version: 1,
    messageImprint,
    certReq: true,
  })
  if (Date.now() < nextRequest) throw Error('timestamp')
  nextRequest = Date.now() + 1050
  const response = await fetch('https://freetsa.org/tsr', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/timestamp-query',
      Accept: 'application/timestamp-reply',
    },
    body: request.toSchema().toBER(false),
    signal: AbortSignal.timeout(14000),
    redirect: 'error',
  })
  if (!response.ok) throw Error('timestamp')
  const bytes = new Uint8Array(await response.arrayBuffer())
  if (bytes.length > 24576) throw Error('timestamp')
  return btoa(String.fromCharCode(...bytes))
}
