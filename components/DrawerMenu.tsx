"use client";

import { useState } from "react";
import { useResume } from "@/context/ResumeContext";
import { useTheme } from "@/context/ThemeContext";
import { addVersion } from "@/utils/versionManager";
import {
  Menu,
  X,
  LayoutTemplate,
  ChevronRight,
  History,
  Trash2,
  RotateCcw,
  Sun,
  Moon,
} from "lucide-react";
import pkg from "@/package.json";

const TEMPLATE_GENERAL = `# 姓名

22岁 / 男 / 本科 / 2026届 / 所在地 / 138xxxx / xxx@qq.com

## 核心技能
**办公技能：** 熟练掌握 Office 套件，具备数据分析能力
**语言能力：** 英语 CET-6，普通话二级甲等
**软技能：** 沟通协调能力、团队协作、时间管理

## 核心项目经历
**某管理系统 | 校内项目 | 项目负责人 | 2024.06 - 2024.09**

**项目介绍：**
基于某技术栈开发的管理系统，解决了某业务痛点。

**技术栈：** Excel、Python、MySQL

**核心职责：**
• 负责需求分析与系统设计，完成数据库建模
• 独立开发核心功能模块，提升业务处理效率 30%

## 教育经历
XX大学 本科 专业名称 2022.09 - 2026.06
资格证书：英语四级（CET-4）
奖项荣誉：校级优秀学生（2024）`;

const TEMPLATE_TECH = `# 姓名

22岁 / 男 / 本科 / 2026届 / 所在地 / 138xxxx / xxx@qq.com

## 核心技能
**前端技术：** 熟练掌握 HTML5、CSS3、JavaScript，熟练使用 Vue.js 及其生态（Vue Router、Axios），具备组件化开发能力
**后端技术：** 熟练掌握 Java 基础，熟悉 Spring Boot、MyBatis 框架，了解面向对象编程思想
**数据库：** 熟悉 MySQL 关系型数据库，具备数据库设计与 SQL 优化能力；了解 Redis 缓存
**开发工具：** 熟练使用 IDEA、VS Code 等开发工具；熟悉 Git 版本控制；熟悉 Linux 常用命令
**基础理论：** 深入理解数据结构与算法、计算机网络、操作系统等核心计算机课程

## 核心项目经历
**电商管理系统 | 个人项目 | 全栈开发 | 2024.12 - 2025.03**

**项目介绍：**
基于 Vue.js + Spring Boot 构建的 B2C 电商平台，包含用户端商品浏览、购物车结算及管理端订单、用户管理功能。

**技术栈：** Vue.js、Vue Router、Axios、Element UI、Spring Boot、MyBatis、MySQL

**核心职责：**
• 前端架构搭建：采用 Vue 全家桶搭建 SPA 应用，组件化开发复用头部、底部及商品卡片组件
• 后台管理实现：独立开发管理员后台，实现商品管理、订单流转及用户权限控制
• 数据交互：使用 Axios 封装统一请求库，完成前后端数据交互与接口联调

## 教育经历
XX大学 本科 软件工程 2022.09 - 2026.06
资格证书：英语四级（CET-4）
奖项荣誉：校级奖学金（2024）`;

type Section = "templates" | "versions" | null;

interface TemplateCard {
  name: string;
  description: string;
  content: string;
}

const templates: TemplateCard[] = [
  {
    name: "通用型简历",
    description: "适用于大多数岗位的基础简历模板",
    content: TEMPLATE_GENERAL,
  },
  {
    name: "技术型简历",
    description: "面向技术岗位，突出项目经验与技术栈",
    content: TEMPLATE_TECH,
  },
];

export default function DrawerMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<Section>(null);
  const { theme, toggleTheme } = useTheme();

  const {
    setResumeText,
    setOptimizedResume,
    versions,
    setVersions,
    restoreVersion,
    removeVersion,
  } = useResume();

  const toggleDrawer = () => setIsOpen((prev) => !prev);

  const handleSectionClick = (section: Section) => {
    setActiveSection((prev) => (prev === section ? null : section));
  };

  const handleTemplateSelect = (content: string) => {
    setResumeText(content);
    setOptimizedResume(content);
    const updated = addVersion(content, "", "template");
    setVersions(updated);
  };

  const handleRestoreVersion = (id: string) => {
    restoreVersion(id);
  };

  const handleDeleteVersion = (id: string) => {
    removeVersion(id);
  };

  return (
    <div
      className={`flex h-full flex-shrink-0 transition-all duration-300 ease-in-out ${
        isOpen ? "w-[310px]" : "w-12"
      }`}
    >
      {/* 图标栏 */}
      <div className="flex w-12 flex-shrink-0 flex-col items-center gap-1.5 bg-app-bg pt-6 pb-3">
        <button
          onClick={toggleDrawer}
          className="rounded-lg p-2 text-theme-muted transition-colors hover:bg-app-surface-alt hover:text-theme-text"
          aria-label={isOpen ? "关闭菜单" : "打开菜单"}
        >
          {isOpen ? <X size={18} /> : <Menu size={18} />}
        </button>

        <div className="my-1 h-px w-6 bg-theme-border" />

        <button
          onClick={() => handleSectionClick("templates")}
          className={`rounded-lg p-2 transition-colors ${
            activeSection === "templates"
              ? "bg-app-surface-alt text-theme-accent"
              : "text-theme-muted hover:bg-app-surface-alt hover:text-theme-text"
          }`}
          title="模板库"
        >
          <LayoutTemplate size={18} />
        </button>

        <button
          onClick={() => handleSectionClick("versions")}
          className={`rounded-lg p-2 transition-colors ${
            activeSection === "versions"
              ? "bg-app-surface-alt text-theme-accent"
              : "text-theme-muted hover:bg-app-surface-alt hover:text-theme-text"
          }`}
          title="版本历史"
        >
          <History size={18} />
        </button>

        {/* 主题切换（底部） */}
        <button
          onClick={toggleTheme}
          className="mt-auto rounded-lg p-2 text-theme-muted transition-colors hover:bg-app-surface-alt hover:text-theme-text"
          title={theme === "dark" ? "切换浅色主题" : "切换深色主题"}
        >
          {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
        </button>
      </div>

      {/* 展开面板 */}
      <div
        className={`flex h-full flex-col border-r border-theme-border bg-app-bg transition-all duration-300 ${
          isOpen ? "w-[272px] opacity-100" : "w-0 overflow-hidden opacity-0"
        }`}
      >
        <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-0.5 p-2 w-[272px]">
          {/* 模板库 */}
          <button
            onClick={() => handleSectionClick("templates")}
            className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium text-theme-text-secondary transition-colors hover:bg-app-surface-alt hover:text-theme-text"
          >
            <span className="flex items-center gap-2">
              <LayoutTemplate size={14} />
              模板库
            </span>
            <ChevronRight
              size={12}
              className={`flex-shrink-0 transition-transform duration-200 ${
                activeSection === "templates" ? "rotate-90" : ""
              }`}
            />
          </button>

          {activeSection === "templates" && (
            <div className="flex flex-col gap-1.5 px-1 pb-1 pt-0.5">
              {templates.map((tpl) => (
                <button
                  key={tpl.name}
                  onClick={() => handleTemplateSelect(tpl.content)}
                  className="rounded-lg border border-theme-border bg-app-surface p-2.5 text-left transition hover:border-theme-border-light"
                >
                  <div className="truncate text-xs font-medium text-theme-text">{tpl.name}</div>
                  <div className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-theme-dim">
                    {tpl.description}
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* 版本历史 */}
          <button
            onClick={() => handleSectionClick("versions")}
            className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium text-theme-text-secondary transition-colors hover:bg-app-surface-alt hover:text-theme-text"
          >
            <span className="flex items-center gap-2">
              <History size={14} />
              版本历史
            </span>
            <ChevronRight
              size={12}
              className={`flex-shrink-0 transition-transform duration-200 ${
                activeSection === "versions" ? "rotate-90" : ""
              }`}
            />
          </button>

          {activeSection === "versions" && (
            <div className="flex flex-col gap-1.5 px-1 pb-1 pt-0.5">
              {versions.length === 0 ? (
                <p className="px-2 py-2 text-center text-[11px] text-theme-dim">暂无版本记录</p>
              ) : (
                versions.map((v) => (
                  <div
                    key={v.id}
                    className="group rounded-lg border border-theme-border bg-app-surface p-2 transition hover:border-theme-border-light"
                  >
                    <div className="flex items-start gap-1.5">
                      <div className="min-w-0 flex-1">
                        <div
                          className="cursor-pointer truncate text-[11px] font-medium text-theme-text hover:text-theme-accent"
                          onClick={() => handleRestoreVersion(v.id)}
                          title="点击恢复此版本"
                        >
                          {v.label}
                        </div>
                        <div className="mt-0.5 text-[10px] text-theme-dim">
                          {v.content.length} 字 · {v.source === "ai_optimize" ? "AI优化" : v.source === "ai_chat" ? "AI对话" : v.source === "manual" ? "手动" : v.source === "upload" ? "上传" : "模板"}
                        </div>
                      </div>
                      <div className="flex flex-shrink-0 gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                        <button
                          onClick={() => handleRestoreVersion(v.id)}
                          className="rounded p-0.5 text-theme-dim hover:bg-app-surface-alt hover:text-theme-accent"
                          title="恢复"
                        >
                          <RotateCcw size={11} />
                        </button>
                        <button
                          onClick={() => handleDeleteVersion(v.id)}
                          className="rounded p-0.5 text-theme-dim hover:bg-theme-danger-bg hover:text-theme-danger"
                          title="删除"
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

        </div>
        <div className="mt-auto border-t border-theme-border px-3 py-2">
          <span className="text-[10px] text-theme-dim">v{pkg.version}</span>
        </div>
      </div>
    </div>
  );
}
