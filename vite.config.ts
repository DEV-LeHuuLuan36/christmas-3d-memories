import { defineConfig } from 'vite';

const repo = process.env.GITHUB_REPOSITORY?.split('/')[1];
const projectPages = process.env.GITHUB_ACTIONS === 'true' && repo && /^(?!\.{1,2}$)[\w.-]+$/.test(repo);
export default defineConfig({ base: projectPages ? `/${repo}/` : '/' });
