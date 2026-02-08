# 粒子效果与手势互动 - 部署指南

这个项目是一个纯静态网页应用，你可以非常容易地将其免费发布到互联网上，分享给朋友。

## 准备工作

确保你已经下载了本项目的所有文件，并且包含 `assets/hand_landmarker.task` 模型文件（代码中已经配置好从本地加载）。

## 方法一：使用 Vercel (推荐，最简单)

Vercel 是一个免费的静态网站托管服务，速度快且配置简单。

1.  注册一个 [Vercel](https://vercel.com/) 账号。
2.  安装 Vercel CLI (如果你熟悉命令行): `npm i -g vercel` 然后运行 `vercel`。
3.  **或者使用网页版上传**:
    *   将你的项目文件夹上传到 GitHub/Gitee 仓库。
    *   在 Vercel 面板中点击 "Add New..." -> "Project"。
    *   导入你的 Git 仓库。
    *   点击 "Deploy"。
4.  等待几秒钟，你会得到一个类似 `https://your-project.vercel.app` 的网址。
5.  **注意**: Vercel 的域名在国内部分地区可能访问较慢，如果需要极其稳定的国内访问，建议使用 Gitee Pages。

## 方法二：使用 Gitee Pages (国内访问最快)

Gitee (码云) 是国内的代码托管平台，Pages 服务在国内访问速度极快。

1.  注册 [Gitee](https://gitee.com/) 账号。
2.  创建一个新的仓库，名称任意。
3.  将本项目所有文件上传到该仓库。
4.  进入仓库页面，点击顶部菜单的 "服务" -> "Gitee Pages"。
5.  选择部署分支 (通常是 `master` 或 `main`)，点击 "启动"。
6.  你将获得一个 `https://yourname.gitee.io/projectname` 的网址。
7.  把这个网址发给朋友即可！

## 方法三：本地运行 (仅自己看)

如果你只是想在自己电脑上运行：

1.  确保安装了 VS Code。
2.  安装 "Live Server" 插件。
3.  右键点击 `index.html`，选择 "Open with Live Server"。

---

## 常见问题

*   **摄像头无法打开**: 请确保浏览器允许了摄像头权限。手机微信内置浏览器可能不支持，建议使用系统自带浏览器 (Safari/Chrome) 打开。
*   **加载卡住**: 检查网络，虽然我们已经优化了 CDN，但首次加载模型 (约 10MB) 仍需几秒钟。
