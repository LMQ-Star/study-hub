/* 计算机 · 科目配置（由 tools/build-cs-data.js 同步 stats/hubTotal/dataVersion） */
(function () {
  "use strict";
  const list = window.STUDY_SUBJECT_CONFIGS = window.STUDY_SUBJECT_CONFIGS || {};
  list.cs = {
    id: "cs",
    order: 3,
    name: "计算机",
    shortName: "计算机",
    icon: "计",
    brand: "计算机刷题",
    profileText: "沛沛专属",
    accent: "#1d5fd6",
    target: 60,
    examDate: "",
    dataUrl: "subjects/cs/data.js",
    legacyKey: "",
    reportUrl: "",
    dataVersion: "1.0.1",
    hubTotal: 191,
    stats: {"items":191,"source":191,"terms":39,"notes":8,"chapters":6,"mocks":7},
    labels: {
      chapterTitle: "按模块刷题",
      chapterShort: "模块",
      notes: "教材过关",
      memory: "速记"
    },
    features: {
      read: true,
      termGuess: true,
      mock: true,
      pomodoro: true,
      allBank: false,
      timeline: false,
      compare: false,
      cards: false
    }
  };
})();
