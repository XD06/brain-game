# 脑力数箱子 (Skyscraper Puzzle)

这是一个基于 React 和 TypeScript 开发的逻辑解谜游戏，包含经典模式、求和模式、迷雾模式、建筑师模式和逆向模式。

## 部署到 Netlify

本项目已配置好 `netlify.toml` 文件，可以直接通过 GitHub 部署到 Netlify。

### 步骤

1.  **推送到 GitHub**
    *   将本项目代码推送到你的 GitHub 仓库。

2.  **在 Netlify 上创建新站点**
    *   登录 [Netlify](https://app.netlify.com/)。
    *   点击 "Add new site" -> "Import an existing project"。
    *   选择 "GitHub"。
    *   授权 Netlify 访问你的 GitHub 账户。
    *   选择你的仓库 `react-example` (或你命名的仓库)。

3.  **配置构建设置**
    *   Netlify 会自动检测 `netlify.toml` 文件中的配置：
        *   **Build command:** `npm run build`
        *   **Publish directory:** `dist`
    *   如果自动检测未生效，请手动填写上述信息。

4.  **设置环境变量**
    *   在部署设置页面，点击 "Show advanced" -> "New variable"。
    *   添加以下环境变量（如果你的应用使用了它们）：
        *   `GEMINI_API_KEY`: 你的 Google Gemini API 密钥（如果使用了 AI 功能）。
        *   `APP_URL`: 你的应用部署后的 URL（例如 `https://your-site-name.netlify.app`）。

5.  **部署**
    *   点击 "Deploy site"。
    *   等待构建完成，Netlify 会提供一个访问链接。

### 注意事项

*   **单页应用 (SPA) 重定向**: `netlify.toml` 文件中已包含重定向规则，确保所有路由都指向 `index.html`，以支持 React 路由（虽然本项目主要使用状态管理路由，但这是 SPA 的最佳实践）。
*   **API 路由**: 本项目的后端逻辑主要在前端处理，`server.ts` 仅用于本地开发和简单的静态文件服务。部署到 Netlify 后，应用将作为静态站点运行。

## 本地开发

1.  安装依赖:
    ```bash
    npm install
    ```

2.  启动开发服务器:
    ```bash
    npm run dev
    ```

3.  构建生产版本:
    ```bash
    npm run build
    ```

## 游戏模式

*   **经典模式**: 标准数独规则。
*   **求和模式**: 边缘数字表示可见楼层的高度之和。
*   **迷雾模式**: 线索在几秒后消失，考验记忆力。
*   **建筑师模式**: 使用罗马数字，锻炼空间想象力。
*   **逆向模式**: 边缘数字表示被遮挡的楼层数量。
