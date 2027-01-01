// 只提取公开 Markdown 的可读文字，不索引图片路径、链接地址、注释或前言。
export function plainText(body=''){
  return body.replace(/<!--[\s\S]*?-->/g,' ').replace(/!?\[([^\]]*)\]\([^)]*\)/g,'$1')
    .replace(/<[^>]+>/g,' ').replace(/^[\s#>*-]+/gm,'').replace(/[*_`~]+/g,'')
    .replace(/\s+/g,' ').trim();
}
