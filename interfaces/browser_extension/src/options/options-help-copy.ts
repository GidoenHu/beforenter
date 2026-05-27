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
    title: "BYOK 连接",
    body: `<p>类似 Cursor 的模型列表：在此<strong>管理全部连接</strong>（Ollama、DeepSeek 等 OpenAI 兼容端点）。</p>
           <p>右侧开关决定是否在<strong>整理浮层</strong>下拉中展示；浮层切换连接会写入当前 active id。</p>
           <p><strong>测试连接</strong>：列表行或编辑弹窗内可探测 <code>/models</code> 或极简 <code>/chat/completions</code>，无需先打开网页浮层。</p>
           <p>列表/弹窗「写入列表」≠ 扩展已生效：须点页面底部<strong>保存</strong>。密钥仅存本机；导出默认脱敏。</p>
           <p>本机 Ollama：<code>http://127.0.0.1:11434/v1</code>，Model 与 <code>ollama list</code> 一致，Key 可留空。</p>
           <p><strong>403 空响应体</strong>：多为 Ollama 未允许扩展来源。完全退出 Ollama 后设置 <code>OLLAMA_ORIGINS="*"</code>（macOS/Linux 终端 <code>OLLAMA_ORIGINS="*" ollama serve</code>；Windows 系统环境变量后重启）。可查看 <code>~/.ollama/logs/server.log</code>。</p>`,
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
