// The gate signs only need eight glyphs. Preserve the typeface metadata and license.
export default {
  base: "./",
  plugins: [
    {
      name: "gate-letters",
      enforce: "pre",
      transform(source, id) {
        if (!id.endsWith("/gentilis.json")) return;
        const typeface = JSON.parse(source);
        typeface.glyphs = Object.fromEntries(
          Object.entries(typeface.glyphs).filter(([c]) =>
            "NUTECHI?".includes(c),
          ),
        );
        return { code: JSON.stringify(typeface), map: null };
      },
    },
  ],
};
