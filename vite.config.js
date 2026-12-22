export default ({ mode }) => ({
  base: "./",
  build: {
    rolldownOptions: {
      input:
        mode === "portable" ? ["index.html"] : ["index.html", "lineup.html", "nutech-campus-tour/index.html"],
    },
  },
  plugins: [
    {
      name: "gate-letters",
      // The gate signs only need eight glyphs. Preserve the typeface metadata and license.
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
});
