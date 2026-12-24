import {env} from "cloudflare:workers"
import {getChatGPTUser, chatGPTSignInPath, chatGPTSignOutPath} from "../../chatgpt-auth"
import {handle} from "../service.mjs"

export const dynamic="force-dynamic"
async function endpoint(request:Request){
  const config=env as unknown as {DB:D1Database,RONA_OWNER_EMAIL?:string}
  return handle(request,{
    db:config.DB, owner:config.RONA_OWNER_EMAIL, identity:await getChatGPTUser(),
    signin:chatGPTSignInPath("/#profil"), signout:chatGPTSignOutPath("/#profil")
  })
}
export {endpoint as GET,endpoint as POST}
