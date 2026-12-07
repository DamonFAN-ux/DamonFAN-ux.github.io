# Damon 的博客

Hugo + PaperMod 个人博客，推送到 `main` 后由 GitHub Actions 自动构建并部署到 GitHub Pages。

- 线上地址：https://damonfan-ux.github.io/
- 仓库地址：https://github.com/DamonFAN-ux/DamonFAN-ux.github.io

## 内容结构

- `content/courses/`：**Courses**，课程笔记、知识梳理与竞赛备赛
- `content/research/`：**Research**，科研项目、论文阅读与技术探索
- `content/life/`：**Life**，随笔、阅读札记与自我反思

标签和搜索页分别位于 `/tags/` 与 `/search/`。

## 本地预览

需要 Hugo Extended 0.146.0 或更高版本：

```bash
hugo server -D
```

打开 http://localhost:1313/ 。

## 新建文章

```bash
# 课程笔记
hugo new content/courses/my-note/index.md

# 科研记录
hugo new content/research/my-project/index.md

# 生活随笔
hugo new content/life/my-post/index.md
```

图片直接放在文章目录中，在 Markdown 里用相对路径引用即可。

## 部署

```bash
git add .
git commit -m "update blog"
git push
```

推送后 GitHub Actions 会自动构建并发布。

首次部署前需要确认：

1. 仓库 **Settings → Pages → Build and deployment → Source** 设为 **GitHub Actions**
2. 免费账号的 Pages 需要仓库为 **public**

如果 workflow 在 `Setup Pages` 步骤失败，通常是上面第 1 步还没设置；设置后重新运行 workflow 即可。
