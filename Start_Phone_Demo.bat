@echo off
setlocal
cd /d "%~dp0"
echo ForceCity Future Post - 24 hour demo only
echo This enables HTTP port 8788 on your private LAN.
echo Use only on trusted private Wi-Fi with fictional test messages.
echo Both devices must stay on the same network.
call Start_ForceCity.bat --lan
