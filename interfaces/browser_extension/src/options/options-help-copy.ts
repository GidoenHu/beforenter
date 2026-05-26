/** 选项页各区块「?」帮助文案（与 options.html 中 data-help-id 对应） */

export const OPTIONS_HELP_COPY: Record<string, { title: string; body: string }> = {
  profile: {
    title: "连接方式",
    body: `<p><strong>本机</strong>：扩展后台请求你配置的 API 根地址下的 <code>/api/optimize</code>，与本地 Web MVP 一致；LLM 与密钥在 Python <code>config.yaml</code>。</p>
           <p><strong>BYOK</strong>：扩展后台直连你填写的 OpenAI 兼容 <code>/chat/completions</code>；API Key 仅存本机扩展存储，页面脚本不读取。</p>
           <p>两种方式互斥，保存后整理浮层会按当前选择发请求。</p>`,
  },
  local: {
    title: "本机 API",
    body: `<p>默认 <code>http://127.0.0.1:8000</code>。需先在本机启动 uvicorn（见扩展 README）。</p>
           <p>存储键 <code>beforenter.localApiBaseUrl</code>；旧键 <code>beforenter.apiBaseUrl</code> 仍会读取并迁移一次。</p>`,
  },
  byok: {
    title: "BYOK",
    body: `<p>Base URL 需含版本路径，例如 <code>https://api.openai.com/v1</code>。</p>
           <p>保存时若填写新 API Key 会覆盖旧值；点「清除 BYOK 密钥」后再保存可删除已存密钥。</p>
           <p>保存 BYOK 地址时，Chrome 可能提示授予该站点主机权限，需同意后才能请求。</p>`,
  },
  generic: {
    title: "通用长文本宿主",
    body: `<p><strong>已内置</strong>（无需开开关）：Google 翻译、Gemini、DeepSeek 等已在 manifest 中注入脚本，显示小圆浮标 B。</p>
           <p>开启下面开关后，会对<strong>任意网站</strong>请求 <code>&lt;all_urls&gt;</code> 权限并启发式扫描大文本框；可能影响性能。</p>
           <p>仅挂载浮标，无点击不会请求 LLM。黑名单：当前页 URL 命中任一行子串时不注入。</p>`,
  },
  customModes: {
    title: "自定义整理模式",
    body: `<p>仅 <strong>BYOK</strong> 路径按此处模板拼装请求；本机 <code>/api/optimize</code> 仍只认 Python 侧已配置的 mode id。</p>
           <p>与内置 id 重名则覆盖内置（浮层 chip 会标注）。存储键 <code>beforenter.customModes</code>，最多 32 条。</p>
           <p>列表修改后需点页面底部「保存」才写入扩展存储；JSON 高级区需先「应用到列表」。</p>`,
  },
};
