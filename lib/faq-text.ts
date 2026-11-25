export interface TextSegment {
  text: string;
  emphasis: boolean;
}

export function splitEmphasis(line: string): TextSegment[] {
  return line
    .split("**")
    .map((text, index) => ({ text, emphasis: index % 2 === 1 }))
    .filter((segment) => segment.text !== "");
}

export function stripEmphasis(line: string): string {
  return line.split("**").join("");
}
