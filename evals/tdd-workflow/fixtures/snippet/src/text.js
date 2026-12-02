// Text helpers for notification titles and previews.

export function capitalize(text) {
  if (text === "") return "";
  return text[0].toUpperCase() + text.slice(1);
}

export function initials(name) {
  return name
    .split(/\s+/)
    .filter((word) => word !== "")
    .map((word) => word[0].toUpperCase())
    .join("");
}
