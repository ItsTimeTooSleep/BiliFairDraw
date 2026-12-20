<script setup lang="ts">
import { ref } from 'vue'
import { Puzzle, Download, CheckCircle2, X } from 'lucide-vue-next'
import { connected } from './bridge'
import { origin } from './client'
import { t } from './ui'
defineProps<{ hideTrigger?: boolean }>()
const dialog = ref<HTMLDialogElement>()
function show() {
  dialog.value?.showModal()
}
defineExpose({ show })
</script>
<template>
  <button v-if="!hideTrigger" type="button" class="text install" @click="show">
    <CheckCircle2 v-if="connected" /><Puzzle v-else />{{
      connected
        ? t('扩展已连接', 'Extension connected')
        : t('安装浏览器扩展', 'Get extension')
    }}
  </button>
  <dialog ref="dialog">
    <div class="line spread">
      <h2>{{ t('连接 BiliFairDraw 扩展', 'Connect the extension') }}</h2>
      <button
        class="icon"
        type="button"
        @click="dialog?.close()"
        aria-label="Close"
      >
        <X />
      </button>
    </div>
    <ol>
      <li>
        {{
          t(
            '下载并解压扩展，保留解压后的文件夹。',
            'Download, unzip and keep the extracted folder.',
          )
        }}
      </li>
      <li>
        {{
          t(
            '打开 Chrome 或 Edge 扩展管理页，开启开发者模式，点击「加载已解压的扩展程序」，选择解压目录。',
            'Open Chrome or Edge extensions, enable Developer mode, choose Load unpacked and select the extracted folder.',
          )
        }}
      </li>
      <li>
        {{
          t(
            '在同一浏览器登录 B 站，刷新此页，然后点击「获取参与名单」。',
            'Sign in to Bilibili in this browser, refresh this page and click Get participants.',
          )
        }}
      </li>
    </ol>
    <p>
      {{
        t(
          '更新扩展时，请在扩展管理页重新加载原目录，再刷新网页。',
          'Already installed? Reload the updated extension in its original folder, then refresh the page.',
        )
      }}
    </p>
    <a class="primary" :href="origin + '/BiliFairDraw.zip'" download
      ><Download />{{ t('下载扩展 ZIP', 'Download extension ZIP') }}</a
    >
  </dialog>
</template>
<style scoped>
dialog {
  text-align: left;
}
li {
  margin: 12px 0;
  line-height: 1.7;
}
ol {
  padding-left: 20px;
}
dialog .primary {
  margin-top: 18px;
}
.install {
  min-height: 35px;
}
</style>
