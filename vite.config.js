import { defineConfig } from 'vite'
import { resolve } from 'node:path'
export default defineConfig({
  build:{target:'es2022',outDir:'js',emptyOutDir:true,lib:{entry:resolve('src/sidebar.js'),name:'CadSidebarPreview',formats:['iife'],fileName:()=> 'sidebar.js'}},
})
