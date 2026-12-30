const [, build, fix] = __VERSION__.split('.');

/** For people reporting a problem: "Alpha 0.18.0 · Build 18". */
export const VERSION_LABEL = `Alpha ${__VERSION__} · Build ${build}${fix === '0' ? '' : `.${fix}`}`;
