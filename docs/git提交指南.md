# Git / GitHub 提交指南（按真实贡献操作）

> 目的：让你的 GitHub 账号下有可核查的、说明准确的实质性提交，并与个人报告中的表4.1和负责模块对应。不要伪造提交日期、作者或哈希。

## 1. 先配置本人身份

```powershell
cd zhiqi-scene-studio
git init
git branch -M main
git config user.name "你的 GitHub 显示名"
git config user.email "你的 GitHub 邮箱（或 GitHub 提供的 noreply 邮箱）"
```

在 GitHub 网页新建一个空仓库（不要勾选自动生成 README）。记下仓库 URL，把远端加上：

```powershell
git remote add origin <你的 GitHub 仓库 URL>
```

## 2. 检查不该上传的内容

`.gitignore` 已忽略 `node_modules/`、`.test-build/`、`oh_modules/`、`build/`、`entry/build/`、签名文件、日志等。提交前运行：

```powershell
git status --short
```

并确认没有以下内容：`node_modules/`、`.test-build/`、`local.properties`、任何 `.p12/.cer/.p7b` 签名文件、私钥、个人无关文档。首次提交前如 `node_modules` 已生成，确保它被忽略而不是被 add。

## 3. 建议提交粒度（不要只做一个巨大提交）

先确认要提交的文件是最终版本，再按下列主题分批 `git add` 与 `git commit`。以下是与表4.1对应的建议；可以按实际进度调整说明，但每条说明应准确描述这次改动。

| 顺序 | 建议命令（示例） | 对应功能/文件 |
|---:|---|---|
| 1 | `git add .gitignore package.json package-lock.json tsconfig.test.json build-profile.json5 oh-package.json5 hvigorfile.ts hvigor AppScope entry/build-profile.json5 entry/oh-package.json5 entry/hvigorfile.ts entry/obfuscation-rules.txt entry/src/main/module.json5 entry/src/main/resources entry/src/main/ets/domain/Models.ts entry/src/main/ets/domain/SeedData.ts` 然后 `git commit -m "chore: 初始化栖居工程脚手架、图标与领域模型/种子数据"` | 工程配置、资源、Models、SeedData（如路径不存在请按实际 `git status` 调整） |
| 2 | `git add entry/src/main/ets/domain/RuleEngine.ts tests/helpers.ts tests/rule_engine.test.ts tests/validator.test.ts tests/all.test.ts tsconfig.test.json` 然后 `git commit -m "feat: 实现规则求值、校验与优先级仲裁引擎及单元测试"` | RuleEngine 及规则/校验测试 |
| 3 | `git add entry/src/main/ets/domain/SceneService.ts entry/src/main/ets/domain/SnapshotCodec.ts entry/src/main/ets/domain/Formatters.ts entry/src/main/ets/service/SceneRuntime.ets entry/src/main/ets/service/PreferencesRepository.ets tests/scene_service.test.ts tests/codec.test.ts tests/formatters.test.ts` 然后 `git commit -m "feat: 实现场景服务、存档编解码与 Preferences 持久化运行时"` | 服务/持久化及测试 |
| 4 | `git add entry/src/main/ets/pages/Index.ets entry/src/main/ets/pages/RuleEditorPage.ets entry/src/main/ets/components entry/src/main/ets/entryability/EntryAbility.ets` 然后 `git commit -m "feat: 完成四页签总览、规则编辑页与自定义 UI 组件"` | UI 页面/组件/入口 |
| 5 | `git add docs README.md tests/all.test.ts`（按实际最新文件） 然后 `git commit -m "docs: 补充需求说明书、架构图、测试输出、报告草稿与使用说明"` | 文档/图/README/录屏 |
| 6（真机验证后） | `git add docs/screenshots docs/demo README.md docs/report` 然后 `git commit -m "docs: 补充 DevEco 实际运行截图、录屏与个人报告"` | 真实证据与报告 |

`git add` 路径写成一行或分多次都可以；请按 `git status` 的实际路径执行。若某文件同时包含两类改动，可以拆分为两次提交或如实写清。

## 4. 推送到 GitHub 并取真实短哈希

```powershell
git push -u origin main
git log --oneline -10
```

把 `git log --oneline` 中的真实短哈希、真实提交说明、实际涉及文件填入个人报告表4.1，替换所有【待补 哈希n】。在 GitHub 网页刷新确认：仓库可见、提交由你的账号显示、文件完整、README 能正常渲染。

## 5. 最后三处信息保持一致

- 学习通作业答案处：**GitHub 仓库链接 + 本人 GitHub 账号名称**（缺任一项按通知为 0 分）；
- 仓库 README 的「选题与作品信息」表；
- 个人报告表1.1及封面信息。

若你实际是小组：每个成员都用本人 GitHub 账号提交自己写的模块，报告中的个人贡献、Commit、架构图标注只写本人真实负责的部分；共用一份仓库、需求说明书和录屏，但个人报告独立撰写。

## 6. 本仓库当前状态

2026-12-30 已实际完成并核验：仓库已公开在 **https://github.com/d1onysus777/zhiqi-scene-studio**，本地为 `main`、remote `origin` 使用 HTTPS，作者提交身份为仓库级 noreply 邮箱 `375226403+d1onysus777@users.noreply.github.com`。

- 初版功能/文档提交：`6052761`、`24ad62c`、`50d74aa`、`e294b0e`、`d5f115d`。
- 2026-12-30 后续有效代码/测试/CI/重构提交：`b8607ef`（CI 门禁）、`d221cec`（SceneRuntime 写队列）、`f0e21b3`（规则编辑页保存重试）、`1fe27dd`（领域边界测试）、`c11f987`（仲裁排序下标）、`220209b`（ArkUI API 迁移到 UIContext）、`f1c2b04`（页面组件拆分）。这些提交分别通过 PR #1–#4 在 CI 通过后以 merge commit 合并，合并分支已删除；GitHub API 核对 Author 均关联 `d1onysus777`。
- README 与最终个人报告表4.1 已回填上述 12 条有效提交短哈希；merge commit、初始文档元数据提交和最终文档同步提交不重复计入有效代码贡献。远端 `main` 与本地一致，工作区干净。
- 仍需本人在学习通答案处粘贴仓库 URL 与账号名并上传最终 Word 报告；若之后改动代码，请继续用真实提交并在报告/README 更新对应记录，不要手改历史哈希或伪造提交。
