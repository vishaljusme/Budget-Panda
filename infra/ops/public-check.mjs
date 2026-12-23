import {checkAndReport} from "./web-release.mjs";
checkAndReport(process.argv[2]||"dist",process.env);
