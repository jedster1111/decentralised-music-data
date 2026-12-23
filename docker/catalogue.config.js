// Bundle runtime dependencies so npm and node_modules stay in the builder.
export default { ssr: { noExternal: true } }
