export function evaluateDisplayRule(expression: string): unknown {
  return new Function(`return (${expression})`)();
}
