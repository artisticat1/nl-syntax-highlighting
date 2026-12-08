import esbuild from "esbuild";
import fs from "fs";

// Bundle tests/*.test.ts to .test-dist/*.test.js, then `node --test .test-dist/` runs them.
const tests = fs
	.readdirSync("tests")
	.filter(f => f.endsWith(".test.ts"))
	.map(f => `tests/${f}`);

fs.rmSync(".test-dist", { recursive: true, force: true });

await esbuild.build({
	entryPoints: tests,
	bundle: true,
	platform: "node",
	format: "cjs",
	outdir: ".test-dist",
	logLevel: "info",
});
