import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {archiveRoot} from './public-reader.mjs';

export const applicationTemplate = ['站点名称', '站点地址', '站点头像', '站点简介']
  .map(label => label + '：').join('\n');

export async function exchangeChannels(root = archiveRoot()) {
  let source;
  try {
    source = await readFile(path.join(root, 'link-exchange.json'), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return {issuesUrl:null, emailUrl:null};
    throw error;
  }
  const config = JSON.parse(source);
  if (!config || typeof config !== 'object' || Array.isArray(config) ||
      Object.keys(config).some(key => !['issuesUrl','email'].includes(key))) {
    throw Error('link-exchange.json 仅接受 issuesUrl 和 email 字段');
  }
  const {issuesUrl, email} = config;
  let issue = null;
  if (issuesUrl != null && issuesUrl !== '') {
    const url = new URL(issuesUrl);
    if (url.origin !== 'https://github.com' || url.username || url.password ||
        !/^\/[A-Za-z0-9-]+\/[\w.-]+\/issues(?:\/new(?:\/choose)?)?\/?$/.test(url.pathname)) {
      throw Error('issuesUrl 需要完整的 GitHub 仓库 Issues 或新建议题地址');
    }
    issue = url.href;
  }
  let mail = null;
  if (email != null && email !== '') {
    if (typeof email !== 'string' || !/^[A-Za-z0-9._+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(email)) {
      throw Error('email 需要单个公开申请邮箱地址');
    }
    mail = 'mailto:' + email + '?subject=' + encodeURIComponent('交换友链申请') +
      '&body=' + encodeURIComponent(applicationTemplate.replaceAll('\n', '\r\n'));
  }
  return {issuesUrl:issue, emailUrl:mail};
}
