export function secureAIOptions() {
  const baseUrl = process.env["HOTEL_SECURE_LINK_URL"];
  return baseUrl ? { baseUrl, headers: { "x-link-key": process.env["HOTEL_CONTROL_KEY"]! } } : {};
}
