function template(name, kind) {
  const cls = `${name}${kind}`;
  const [dep, parent, methods] = kind === 'PM'
    ? ['siebel/pmodel', 'PresentationModel', ['Init', 'Setup']]
    : ['siebel/phyrenderer', 'PhysicalRenderer', ['Init', 'ShowUI', 'BindEvents', 'BindData', 'EndLife']];
  const body = methods.map(m => `      ${cls}.prototype.${m} = function () {
        SiebelAppFacade.${cls}.superclass.${m}.apply(this, arguments);
      };`).join('\n\n');
  return `if (typeof (SiebelAppFacade.${cls}) === "undefined") {
  SiebelJS.Namespace("SiebelAppFacade.${cls}");
  define("siebel/custom/${cls}", ["${dep}"], function () {
    SiebelAppFacade.${cls} = (function () {
      function ${cls}() {
        SiebelAppFacade.${cls}.superclass.constructor.apply(this, arguments);
      }
      SiebelJS.Extend(${cls}, SiebelAppFacade.${parent});

${body}

      return ${cls};
    }());
    return "SiebelAppFacade.${cls}";
  });
}
`;
}
module.exports = { template };
