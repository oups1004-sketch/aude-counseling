function retired() {
  return new Response(null, {status:410})
}
export {retired as GET, retired as POST}
