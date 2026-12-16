// Optional assertions for deployment pipelines. No network, keys or environment
// data are copied into the client by this check.
export function verifyTarget(d,env={}){
  if(!['browser','managed','self-hosted','postgres'].includes(d.mode)||d.format!=='budget-panda/mobile/1'||d.apiVersion!==1||d.minClient!==1||!d.capabilities?.includes('web'))throw Error("Unsupported mobile descriptor.");
  if(env.BP_EXPECT_MODE&&env.BP_EXPECT_MODE!==d.mode)throw Error("Wrong deployment mode. Check BP_EXPECT_MODE and the public project settings in the build environment.");
  const project=d.project;
  if(d.mode==='browser'){
    if(project||env.BP_EXPECT_PROJECT)throw Error("A browser-only build cannot provide shared sign-in. Configure the project before deploying.");
    return;
  }
  if(!project?.url||!project?.key||!['rest','auth','pkce'].every(cap=>d.capabilities.includes(cap)))throw Error("Incomplete sign-in profile.");
  if(d.mode==='postgres'&&d.site!==project.url)throw Error("Standalone API must use the site origin.");
  if(env.BP_EXPECT_PROJECT&&env.BP_EXPECT_PROJECT.trim().replace(/\/$/,'')!==project.url)throw Error("The configured project does not match BP_EXPECT_PROJECT. Check the target environment.");
  if((env.BP_EXPECT_MODE||env.BP_EXPECT_PROJECT)&&/replace_me_at_installation|replace_with_your/i.test(project.key))throw Error("Replace the example public key before promotion.");
}
