const TelegramBot = require("node-telegram-bot-api")
const express = require("express")
const bodyParser = require("body-parser")
const fs = require("fs")

const BOT_TOKEN = process.env.BOT_TOKEN
const DOMAIN = process.env.DOMAIN
const OWNER_ID = Number(process.env.OWNER_ID)

const bot = new TelegramBot(BOT_TOKEN,{polling:true})

const app = express()
app.use(bodyParser.urlencoded({extended:true}))
app.use(bodyParser.json())

let db = {}

if(fs.existsSync("db.json")){
 db = JSON.parse(fs.readFileSync("db.json"))
}

function saveDB(){
 fs.writeFileSync("db.json",JSON.stringify(db,null,2))
}

function getUser(id){

 if(!db[id]){
  db[id] = {
   credits:5,
   mails:[]
  }
 }

 return db[id]
}

function randomMail(){

 const str = Math.random().toString(36).substring(2,9)

 return `${str}@${DOMAIN}`

}

function mailTaken(mail){

 for(const u in db){

  if(db[u].mails.includes(mail)){
   return true
  }

 }

 return false
}

console.log("🤖 Temp Mail Bot Running")

bot.onText(/\/start/,msg=>{

 const id = msg.from.id
 const user = getUser(id)

 bot.sendMessage(id,

`✨ *Temp Mail Generator*

📊 Account Info

📧 Emails Created: ${user.mails.length}
💳 Credits: ${user.credits}

👇 Use buttons below`,
{
parse_mode:"Markdown",
reply_markup:{
inline_keyboard:[
[
{ text:"📧 Generate Email", callback_data:"gen"}
],
[
{ text:"✏ Custom Email", callback_data:"custom"}
],
[
{ text:"📜 My Emails", callback_data:"mails"},
{ text:"💳 Credits", callback_data:"credits"}
]
]
}
})

})

bot.on("callback_query",query=>{

 const id = query.message.chat.id
 const user = getUser(id)

 if(query.data === "gen"){

  if(id !== OWNER_ID && user.credits <= 0){

   bot.sendMessage(id,"❌ No credits left")

   return
  }

  if(id !== OWNER_ID){
   user.credits -= 1
  }

  let mail = randomMail()

  while(mailTaken(mail)){
   mail = randomMail()
  }

  user.mails.push(mail)

  saveDB()

  bot.sendMessage(id,

`🎉 *Email Generated*

📧 ${mail}

💳 Credits Left: ${user.credits}

📩 Send emails here`,
{parse_mode:"Markdown"})

 }

 if(query.data === "mails"){

  if(user.mails.length === 0){

   bot.sendMessage(id,"📭 No mails yet")

   return
  }

  let text = "📜 *Your Emails*\n\n"

  user.mails.forEach(m=>{

   text += `📧 ${m}\n`

  })

  bot.sendMessage(id,text,{parse_mode:"Markdown"})

 }

 if(query.data === "credits"){

  bot.sendMessage(id,
`💳 *Credits:* ${user.credits}`,
{parse_mode:"Markdown"})

 }

 if(query.data === "custom"){

  bot.sendMessage(id,

`✏ Send custom name

Example:

amazon

You will get

amazon@${DOMAIN}`)

 }

})

bot.on("message",msg=>{

 const id = msg.from.id

 if(!msg.text) return

 if(msg.text.startsWith("/")) return

 const user = getUser(id)

 const name = msg.text.replace(/[^a-zA-Z0-9]/g,"")

 if(name.length < 3) return

 const mail = `${name}@${DOMAIN}`

 if(mailTaken(mail)){

  bot.sendMessage(id,"❌ Email already taken")

  return
 }

 if(id !== OWNER_ID && user.credits <= 0){

  bot.sendMessage(id,"❌ No credits")

  return
 }

 if(id !== OWNER_ID){
  user.credits -= 1
 }

 user.mails.push(mail)

 saveDB()

 bot.sendMessage(id,

`🎉 Custom Email Created

📧 ${mail}`)

})

bot.onText(/\/addcredit (.+) (.+)/,(msg,match)=>{

 if(msg.from.id !== OWNER_ID) return

 const uid = match[1]
 const amount = parseInt(match[2])

 const user = getUser(uid)

 user.credits += amount

 saveDB()

 bot.sendMessage(uid,
`🎁 Admin added ${amount} credits`)

})

bot.onText(/\/giveall (.+)/,(msg,match)=>{

 if(msg.from.id !== OWNER_ID) return

 const amount = parseInt(match[1])

 for(const u in db){

  db[u].credits += amount

  bot.sendMessage(u,
`🎁 Admin gifted ${amount} credits`)
 }

 saveDB()

 bot.sendMessage(msg.chat.id,"✅ Done")

})

bot.onText(/\/panel/,msg=>{

 if(msg.from.id !== OWNER_ID) return

 const users = Object.keys(db).length

 let mails = 0

 for(const u in db){
  mails += db[u].mails.length
 }

 bot.sendMessage(msg.chat.id,

`👑 Admin Panel

👥 Users: ${users}
📧 Total Emails: ${mails}`)

})

app.post("/mailgun",(req,res)=>{

 const recipient = req.body.recipient
 const subject = req.body.subject
 const message = req.body["body-plain"]

 for(const u in db){

  if(db[u].mails.includes(recipient)){

   bot.sendMessage(u,

`📩 *New Email*

📧 To: ${recipient}

📝 Subject: ${subject}

💬 Message

${message}`,
{parse_mode:"Markdown"})

  }

 }

 res.send("ok")

})

app.get("/",(req,res)=>{

 res.send("Temp Mail Bot Running")

})

const PORT = process.env.PORT || 3000

app.listen(PORT)