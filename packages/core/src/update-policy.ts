export function updatePolicy(packaged:boolean,portable:boolean,platform:string,config:string|undefined){
  const supported=packaged&&!portable&&platform==='win32'
  // Recognize the block or inline list forms emitted by electron-builder.
  // Fail conservatively: an ambiguous publisher configuration still needs confirmation.
  const inline=config?.match(/^publisherName:[ \t]*\[[ \t]*([^\]\r\n]+)\][ \t]*$/m)?.[1]?.trim()
  const block=config?.match(/^publisherName:[ \t]*\r?\n[ \t]*-[ \t]+([^\r\n]+)/m)?.[1]?.trim()
  const publisher=inline??block
  const publisherConfigured=!!publisher&&!/^(?:null|~|""|'')$/i.test(publisher)
  return {supported,canInstall:supported&&!!config,publisherConfigured}
}
