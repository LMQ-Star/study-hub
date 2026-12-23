/* 科目注册表：新增科目时，加入配置文件并在 order 中登记。 */
(function () {
  "use strict";
  const order = ["history", "anatomy", "cs"];
  const configs = window.STUDY_SUBJECT_CONFIGS || {};
  window.STUDY_SUBJECTS = order.map(function (id) { return configs[id]; }).filter(Boolean);
  window.studySubjectById = function (id) {
    return window.STUDY_SUBJECTS.find(function (s) { return s.id === id; }) || null;
  };
})();
