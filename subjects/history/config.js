/* 中国近现代史纲要 · 科目配置 */
(function () {
  "use strict";
  const list = window.STUDY_SUBJECT_CONFIGS = window.STUDY_SUBJECT_CONFIGS || {};
  list.history = {
    id: "history",
    order: 1,
    name: "中国近现代史纲要",
    shortName: "近代史",
    icon: "史",
    brand: "纲要刷题",
    profileText: "沛沛专属",
    accent: "#a61b29",
    target: 60,
    examDate: "2026-12-28",
    dataUrl: "subjects/history/data.js",
    reportUrl: "sources/nanhua/%E6%A3%80%E7%B4%A2%E6%8A%A5%E5%91%8A.md",
    legacyKey: "modern_history_review_v1",
    dataVersion: "1.0.2",
    hubTotal: 1407,
    stats: { items: 2020, source: 1407, terms: 513, notes: 54, chapters: 9 },
    labels: {
      chapterTitle: "按章刷题",
      chapterShort: "章",
      notes: "教材过关",
      memory: "速记"
    },
    features: {
      read: true,
      termGuess: true,
      mock: true,
      pomodoro: true,
      timeline: true,
      compare: true,
      cards: true
    }
  };
})();
