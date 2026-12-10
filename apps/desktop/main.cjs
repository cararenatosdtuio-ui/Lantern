const { app, BrowserWindow, shell } = require("electron");
const path = require("node:path");
const APP_URL = "https://lantern-platform.onrender.com";\nconst APP_ORIGIN = new URL(APP_URL).origin;
function createWindow(){const win=new BrowserWindow({width:1440,height:900,minWidth:900,minHeight:620,title:"LANTERN",backgroundColor:"#090810",autoHideMenuBar:true,webPreferences:{preload:path.join(__dirname,"preload.cjs"),contextIsolation:true,nodeIntegration:false,sandbox:true}});win.loadURL(APP_URL);win.webContents.setWindowOpenHandler(({url})=>{if(url.startsWith("https://")&&new URL(url).origin!==APP_ORIGIN)shell.openExternal(url);return {action:"deny"};});win.webContents.on("will-navigate",(event,url)=>{if(new URL(url).origin!==APP_ORIGIN){event.preventDefault();if(url.startsWith("https://"))shell.openExternal(url);}});}
app.whenReady().then(()=>{createWindow();app.on("activate",()=>{if(BrowserWindow.getAllWindows().length===0)createWindow();});});
app.on("window-all-closed",()=>{if(process.platform!=="darwin")app.quit();});
