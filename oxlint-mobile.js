const widths = new Set([
  "borderWidth",
  "borderTopWidth",
  "borderRightWidth",
  "borderBottomWidth",
  "borderLeftWidth",
  "borderStartWidth",
  "borderEndWidth",
]);
const images = new Set(["Image", "Animated.Image"]);

function keyOf(property) {
  if (property.type !== "Property" || property.computed) return "";
  return property.key.type === "Identifier" ? property.key.name : String(property.key.value);
}

function dashed(object) {
  return object.properties.some(
    (property) => keyOf(property) === "borderStyle" && property.value.value !== "solid",
  );
}

function tagOf(name) {
  return name.type === "JSXMemberExpression"
    ? `${tagOf(name.object)}.${name.property.name}`
    : name.name;
}

function objects(node) {
  if (node.type === "ObjectExpression") return [node];
  if (node.type === "ArrayExpression")
    return node.elements.flatMap((item) => (item ? objects(item) : []));
  if (node.type === "LogicalExpression") return objects(node.right);
  if (node.type === "ConditionalExpression")
    return [...objects(node.consequent), ...objects(node.alternate)];
  return [];
}

export default {
  meta: { name: "mobile" },
  rules: {
    "theme-colors": {
      meta: {
        type: "problem",
        schema: [],
        messages: { raw: "Take the colour from src/theme.ts, with `fade` for a see-through one." },
      },
      create(context) {
        return {
          Literal(node) {
            if (typeof node.value === "string" && /^(#[\da-f]{3,8}|rgba?\(.*)$/i.test(node.value))
              context.report({ node, messageId: "raw" });
          },
        };
      },
    },
    "smooth-when-tilted": {
      meta: {
        type: "problem",
        schema: [],
        messages: {
          clip: "iOS draws a clip jagged inside a tilted view. Shape it with a fill, or bake the shape into the bitmap.",
          border:
            "iOS draws the inside edge of a border jagged on a tilted view. Put a fill behind a smaller fill.",
          image:
            "An image clips to its radius, and iOS draws that clip jagged when tilted. Bake the corners into the bitmap.",
        },
      },
      create(context) {
        return {
          Property(node) {
            const key = keyOf(node);
            if (key === "overflow" && node.value.value === "hidden")
              context.report({ node, messageId: "clip" });
            if (widths.has(key) && !dashed(node.parent))
              context.report({ node, messageId: "border" });
          },
          JSXOpeningElement(node) {
            if (!images.has(tagOf(node.name))) return;
            for (const attribute of node.attributes) {
              if (attribute.type !== "JSXAttribute" || attribute.name.name !== "style") continue;
              if (attribute.value?.type !== "JSXExpressionContainer") continue;
              for (const object of objects(attribute.value.expression))
                for (const property of object.properties)
                  if (keyOf(property) === "borderRadius")
                    context.report({ node: property, messageId: "image" });
            }
          },
        };
      },
    },
  },
};
