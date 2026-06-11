"use client";

import { useState } from "react";
import { useResume } from "@/context/ResumeContext";
import { addVersion } from "@/utils/versionManager";
import {
  Menu,
  X,
  LayoutTemplate,
  Settings,
  ChevronRight,
  Cpu,
  History,
  Trash2,
  RotateCcw,
} from "lucide-react";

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

type Section = "templates" | "settings" | "versions" | null;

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
    // 模板导入自动存版本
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
      className={`flex h-full flex-shrink-0 transition-all duration-300 ease-in-out will-change-transform ${
        isOpen ? "w-[260px]" : "w-16"
      }`}
    >
      {/* ── 图标栏（始终可见）── */}
      <div className="flex w-16 flex-shrink-0 flex-col items-center gap-2 bg-gray-900 py-4">
        <button
          onClick={toggleDrawer}
          className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-gray-800 hover:text-white"
          aria-label={isOpen ? "关闭菜单" : "打开菜单"}
        >
          {isOpen ? <X size={20} /> : <Menu size={20} />}
        </button>

        <div className="my-1 h-px w-8 bg-gray-700" />

        <button
          onClick={() => handleSectionClick("templates")}
          className={`rounded-lg p-2 transition-colors ${
            activeSection === "templates"
              ? "bg-gray-800 text-indigo-400"
              : "text-gray-400 hover:bg-gray-800 hover:text-white"
          }`}
          title="模板库"
        >
          <LayoutTemplate size={20} />
        </button>

        <button
          onClick={() => handleSectionClick("versions")}
          className={`rounded-lg p-2 transition-colors ${
            activeSection === "versions"
              ? "bg-gray-800 text-indigo-400"
              : "text-gray-400 hover:bg-gray-800 hover:text-white"
          }`}
          title="版本历史"
        >
          <History size={20} />
        </button>

        <button
          onClick={() => handleSectionClick("settings")}
          className={`rounded-lg p-2 transition-colors ${
            activeSection === "settings"
              ? "bg-gray-800 text-indigo-400"
              : "text-gray-400 hover:bg-gray-800 hover:text-white"
          }`}
          title="设置"
        >
          <Settings size={20} />
        </button>
      </div>

      {/* ── 展开面板（260 - 64 = 196px）── */}
      <div
        className={`flex h-full flex-col overflow-y-auto overflow-x-hidden border-r border-gray-200 bg-gray-50 transition-all duration-300 ${
          isOpen ? "w-[196px] opacity-100" : "w-0 overflow-hidden opacity-0"
        }`}
      >
        <div className="flex w-[196px] flex-shrink-0 flex-col gap-1 p-3">
          {/* 模板库 */}
          <button
            onClick={() => handleSectionClick("templates")}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-200"
          >
            <span className="flex min-w-0 items-center gap-2">
              <LayoutTemplate size={16} className="flex-shrink-0" />
              <span className="truncate">模板库</span>
            </span>
            <ChevronRight
              size={14}
              className={`flex-shrink-0 transition-transform duration-200 ${
                activeSection === "templates" ? "rotate-90" : ""
              }`}
            />
          </button>

          {/* 模板子面板 */}
          <div
            className={`overflow-hidden transition-all duration-300 ${
              activeSection === "templates" ? "max-h-96 opacity-100" : "max-h-0 opacity-0"
            }`}
          >
            <div className="flex flex-col gap-2 px-1 pb-2 pt-1">
              {templates.map((tpl) => (
                <button
                  key={tpl.name}
                  onClick={() => handleTemplateSelect(tpl.content)}
                  className="rounded-lg border border-gray-200 bg-white p-3 text-left transition-all hover:border-indigo-300 hover:shadow-sm"
                >
                  <div className="truncate text-sm font-medium text-gray-800">
                    {tpl.name}
                  </div>
                  <div className="mt-1 line-clamp-2 text-xs leading-relaxed text-gray-500">
                    {tpl.description}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* 版本历史 */}
          <button
            onClick={() => handleSectionClick("versions")}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-200"
          >
            <span className="flex min-w-0 items-center gap-2">
              <History size={16} className="flex-shrink-0" />
              <span className="truncate">版本历史</span>
            </span>
            <ChevronRight
              size={14}
              className={`flex-shrink-0 transition-transform duration-200 ${
                activeSection === "versions" ? "rotate-90" : ""
              }`}
            />
          </button>

          {/* 版本子面板 */}
          <div
            className={`overflow-hidden transition-all duration-300 ${
              activeSection === "versions" ? "max-h-[600px] opacity-100" : "max-h-0 opacity-0"
            }`}
          >
            <div className="flex flex-col gap-2 px-1 pb-2 pt-1">
              {versions.length === 0 ? (
                <p className="px-2 py-3 text-center text-xs text-gray-400">
                  暂无版本记录
                </p>
              ) : (
                versions.map((v) => (
                  <div
                    key={v.id}
                    className="group rounded-lg border border-gray-200 bg-white p-2.5 transition-all hover:border-indigo-300 hover:shadow-sm"
                  >
                    <div className="flex items-start gap-2">
                      <div className="min-w-0 flex-1">
                        <div
                          className="cursor-pointer truncate text-xs font-medium text-gray-800 hover:text-indigo-600"
                          onClick={() => handleRestoreVersion(v.id)}
                          title="点击恢复此版本"
                        >
                          {v.label}
                        </div>
                        <div className="mt-0.5 text-[10px] text-gray-400">
                          {v.content.length} 字 · {v.source === "ai_optimize" ? "AI优化" : v.source === "ai_chat" ? "AI对话" : v.source === "manual" ? "手动编辑" : v.source === "upload" ? "文件上传" : "模板"}
                        </div>
                      </div>
                      <div className="flex flex-shrink-0 gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                        <button
                          onClick={() => handleRestoreVersion(v.id)}
                          className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-indigo-600"
                          title="恢复此版本"
                        >
                          <RotateCcw size={13} />
                        </button>
                        <button
                          onClick={() => handleDeleteVersion(v.id)}
                          className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-500"
                          title="删除此版本"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* 设置 */}
          <button
            onClick={() => handleSectionClick("settings")}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-200"
          >
            <span className="flex min-w-0 items-center gap-2">
              <Settings size={16} className="flex-shrink-0" />
              <span className="truncate">设置</span>
            </span>
            <ChevronRight
              size={14}
              className={`flex-shrink-0 transition-transform duration-200 ${
                activeSection === "settings" ? "rotate-90" : ""
              }`}
            />
          </button>

          {/* 设置子面板 */}
          <div
            className={`overflow-hidden transition-all duration-300 ${
              activeSection === "settings" ? "max-h-48 opacity-100" : "max-h-0 opacity-0"
            }`}
          >
            <div className="flex flex-col gap-3 px-1 pb-2 pt-2">
              <div className="rounded-lg border border-gray-200 bg-white p-3">
                <div className="flex items-center gap-1.5 text-xs text-gray-500">
                  <Cpu size={12} />
                  <span>当前模型</span>
                </div>
                <div className="mt-1 truncate text-sm font-medium text-gray-800">
                  DeepSeek Chat
                </div>
              </div>

              <div className="rounded-lg border border-gray-200 bg-white p-3">
                <div className="text-xs text-gray-500">API 状态</div>
                <div className="mt-1 flex items-center gap-1.5">
                  <span className="h-2 w-2 flex-shrink-0 rounded-full bg-green-500" />
                  <span className="text-sm font-medium text-gray-800">已配置</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
