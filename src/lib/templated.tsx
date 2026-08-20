import React from "react";

interface TemplatedProps {
  template: string;
  children: React.ReactNode;
}
function Templated({ template, children }: TemplatedProps) {
  const valuesByName = React.Children.toArray(children).reduce((acc, child) => {
    if (React.isValidElement<{ name: string; children: React.ReactNode }>(child) && child.type === Field && child.props.name) {
      acc[child.props.name] = child;
    }
    return acc;
  }, {} as Record<string, React.ReactNode>);

  const parsed = parseTemplate(template);

  return (
    <>
      {parsed.map((part, index) => {
        if ("text" in part) {
          return <span key={index}>{part.text}</span>;
        } else if ("name" in part) {
          const value = valuesByName[part.name];
          if (value) {
            return <React.Fragment key={index}>{value}</React.Fragment>;
          } else {
            console.warn(`No value provided for placeholder: ${part.name}`);
            return (
              <span key={index}>
                %
                {part.name}
                %
              </span>
            );
          }
        }
        return null;
      })}
    </>
  );
}

function Field({ name, children }: { name: string; children: React.ReactNode }) {
  void name;

  return children;
}

function parseTemplate(template: string): ({ text: string } | { name: string })[] {
  const regex = /%(\w+)%/g;
  const parts: ({ text: string } | { name: string })[] = [];
  let lastIndex = 0;
  let match;
  while ((match = regex.exec(template)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ text: template.slice(lastIndex, match.index) });
    }
    parts.push({ name: match[1] });
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < template.length) {
    parts.push({ text: template.slice(lastIndex) });
  }
  return parts;
}
Templated.Field = Field;

export default Templated;
