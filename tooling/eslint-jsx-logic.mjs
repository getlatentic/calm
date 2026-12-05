const COMPUTE = "filter|sort|toSorted|reduce|some|every|find|findIndex|includes|join|slice|concat|flatMap|startsWith|endsWith|indexOf|replace|split|trim|toFixed|toLowerCase|toUpperCase";

const message = (what) =>
  `${what} in JSX or a prop is logic. Compute it in a pure function or hook and pass the result.`;

/** Markup holds names and results; every decision, check and computation lives outside it. */
export const jsxLogicRules = [
  { selector: "JSXExpressionContainer ConditionalExpression", message: message("A ternary") },
  { selector: "JSXExpressionContainer LogicalExpression[operator='||']", message: message("`||`") },
  { selector: "JSXExpressionContainer LogicalExpression[operator='??']", message: message("`??`") },
  {
    selector:
      "JSXExpressionContainer LogicalExpression[operator='&&'][left.type!='Identifier'][left.type!='MemberExpression']",
    message: message("A condition"),
  },
  {
    selector: "JSXExpressionContainer LogicalExpression[operator='&&'] > LogicalExpression.left",
    message: message("A chained condition"),
  },
  { selector: "JSXExpressionContainer BinaryExpression", message: message("A comparison or arithmetic") },
  { selector: "JSXExpressionContainer UnaryExpression[operator='!']", message: message("A negation") },
  {
    selector: `JSXExpressionContainer CallExpression[callee.property.name=/^(${COMPUTE})$/]`,
    message: message("A filter, sort, search or string operation"),
  },
  {
    selector:
      "JSXExpressionContainer ArrowFunctionExpression > BlockStatement > :not(ReturnStatement):nth-child(2)",
    message: message("A handler with several statements"),
  },
];

const MAX_PROPS = 5;

/** A component takes few props: more than that is several components or one named object. */
export const propCountRules = [
  {
    selector: `JSXOpeningElement[name.name=/^[A-Z]/][attributes.length>${MAX_PROPS}]`,
    message: `A component is given at most ${MAX_PROPS} props. Group them into one named object or split the component.`,
  },
  {
    selector: `TSInterfaceDeclaration[id.name=/Props$/][body.body.length>${MAX_PROPS}]`,
    message: `A props type has at most ${MAX_PROPS} members. Group them or split the component.`,
  },
  {
    selector: `TSTypeAliasDeclaration[id.name=/Props$/] > TSTypeLiteral[members.length>${MAX_PROPS}]`,
    message: `A props type has at most ${MAX_PROPS} members. Group them or split the component.`,
  },
];
