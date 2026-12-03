export function updatePolicy(packaged:boolean,portable:boolean,platform:string,config:string|undefined){
  const supported=packaged&&!portable&&platform==='win32'
  // A publisher is configuration, not proof that any particular installer is signed.
  const publisherConfigured=!!config&&/^publisherName:\s*(?:\[\s*["']?[^\]\s]+|\r?\n\s*-\s*\S+|[^\r\n\s][^\r\n]*)/m.test(config)&&!/^publisherName:\s*(?:null|\[\]|""|'')\s*$/m.test(config)
  return {supported,canInstall:supported&&!!config,publisherConfigured}
}
