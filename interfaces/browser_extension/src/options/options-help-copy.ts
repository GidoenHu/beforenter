/** 选项页各区块「?」帮助文案（与 options.html 中 data-help-id 对应） */

export const OPTIONS_HELP_COPY: Record<string, { title: string; body: string }> = {
  profile: {
    title: "连接方式",
    body: `<p><strong>产品优先级</strong>：本扩展是 Web 审查台（Landing / Review / Restore）的 <em>before-Enter</em> 延伸，不是第二主产品。PII 检测→审查→脱敏为主；「整理 / optimise」为次要便利。</p>
           <p><strong>本机 API</strong>：连本机 BeforEnter Web（默认 <code>http://127.0.0.1:8000</code>），与 <code>core/</code> 同源；完整审查闭环请优先用网页 Review / Restore。</p>
           <p><strong>BYOK</strong>：扩展后台直连你配置的 OpenAI 兼容 <code>/chat/completions</code>（云端或本机 Ollama 等），主要用于整理类请求；API Key 仅存本机扩展存储。</p>
           <p>两种方式互斥；商店安装的 zip <strong>不包含</strong> Python 服务，选本机路径须自行启动本地项目。</p>`,
  },
  local: {
    title: "本机 API",
    body: `<p>默认 <code>http://127.0.0.1:8000</code>。须在本机仓库启动，例如 <code>uvicorn interfaces.web.app:app --port 8000</code>（见扩展 README）。</p>
           <p>完整 PII 审查请打开 Web 控制台的 Review / Restore；扩展侧的整理 mode（clarity / concise 等）由 Python <code>prompts/default.yaml</code> 解释，属次要路径。</p>
           <p>存储键 <code>beforenter.localApiBaseUrl</code>；旧键 <code>beforenter.apiBaseUrl</code> 仍会读取并迁移一次。</p>`,
  },
  byok: {
    title: "BYOK 连接（整理次要路径）",
    body: `<p>用于<strong>整理 / polish</strong>便利，不能替代 Web 审查证据链。</p>
           <p>云端与<strong>本机大模型</strong>均可（Ollama、DeepSeek 等 OpenAI 兼容端点）。浮层标题栏可切换已启用的连接。</p>
           <p><strong>测试连接</strong>：列表行或编辑弹窗内可探测 <code>/models</code> 或极简 <code>/chat/completions</code>。</p>
           <p>列表/弹窗「写入列表」≠ 扩展已生效：须点页面底部<strong>保存</strong>。密钥仅存本机；导出默认脱敏。</p>
           <p>本机 Ollama：<code>http://127.0.0.1:11434/v1</code>，Model 与 <code>ollama list</code> 一致，Key 可留空。</p>
           <p><strong>本机 Ollama 403</strong>：v0.0.19 起扩展会自动处理跨域；请重载扩展后再测。若仍失败，菜单栏 Ollama 不读 <code>.zshrc</code>，需 <code>launchctl setenv OLLAMA_ORIGINS '*'</code> 后退出并重启 Ollama。</p>`,
  },
  generic: {
    title: "输入框浮标（全网）",
    body: `<p>扩展在<strong>几乎所有网站</strong>（含 iframe 内）运行脚本；<strong>聚焦</strong>可编辑框（含搜索框、回复框）即显示小圆浮标 B。ChatGPT 仍走工具栏适配，不重复浮标。</p>
           <p>取消勾选 = 暂停全网浮标；改设置或重载扩展后请<strong>刷新标签页</strong>。</p>
           <p>仅挂载浮标，无点击不会请求 LLM。黑名单：当前页 URL 命中任一行子串时不显示。</p>`,
  },
  customModes: {
    title: "自定义整理模式",
    body: `<p>仅 <strong>BYOK</strong> 路径按此处模板拼装请求；本机 <code>/api/optimize</code> 仍只认 Python 侧已配置的 mode id。</p>
           <p>与内置 id 重名则覆盖内置（浮层 chip 会标注）。存储键 <code>beforenter.customModes</code>，最多 32 条。</p>
           <p>列表修改后需点页面底部「保存」才写入扩展存储；JSON 高级区需先「应用到列表」。</p>`,
  },
};
