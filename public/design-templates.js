/* === DESIGN TEMPLATES === */
const DESIGN_TEMPLATES = [
    // ==================== ROBLOX GUI ====================
    {
        id: "health-bar",
        name: "Health Bar",
        category: "roblox",
        description: "HP bar with UICorner, UIGradient fill, and UIStroke outline",
        icon: "\u2764\uFE0F",
        canvasSize: { w: 500, h: 350 },
        presetCode: `-- Health Bar Functionality
local maxHealth = 100
local currentHealth = 75

local function updateHealthBar(health)
    currentHealth = math.clamp(health, 0, maxHealth)
    local ratio = currentHealth / maxHealth
    healthFill.Size = UDim2.new(ratio, 0, 1, 0)
    healthText.Text = currentHealth .. " / " .. maxHealth

    -- Color shifts: green > yellow > red
    if ratio > 0.5 then
        healthFill.BackgroundColor3 = Color3.fromRGB(0, 184, 148)
    elseif ratio > 0.25 then
        healthFill.BackgroundColor3 = Color3.fromRGB(253, 203, 110)
    else
        healthFill.BackgroundColor3 = Color3.fromRGB(214, 48, 49)
    end
end

-- Connect to character health
local character = player.Character or player.CharacterAdded:Wait()
local humanoid = character:WaitForChild("Humanoid")
humanoid.HealthChanged:Connect(function(health)
    updateHealthBar(health)
end)
updateHealthBar(humanoid.Health)`,
        elements: [
            { id: "hb-bg", type: "Frame", label: "BarBackground", x: 150, y: 150, w: 200, h: 28, props: { backgroundColor: "#2d2d2d" } },
            { id: "hb-bg-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 8 }, parent: "hb-bg" },
            { id: "hb-bg-stroke", type: "UIStroke", label: "UIStroke", x: 0, y: 0, w: 60, h: 18, props: { strokeColor: "#555555", strokeThickness: 1, strokeTransparency: 0, applyStrokeMode: "Contextual" }, parent: "hb-bg" },
            { id: "hb-fill", type: "Frame", label: "HealthFill", x: 0, y: 0, w: 150, h: 28, props: { backgroundColor: "#00b894" }, parent: "hb-bg" },
            { id: "hb-fill-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 8 }, parent: "hb-fill" },
            { id: "hb-fill-gradient", type: "UIGradient", label: "UIGradient", x: 0, y: 0, w: 60, h: 18, props: { gradientColor1: "#00b894", gradientColor2: "#55efc4", gradientRotation: 0 }, parent: "hb-fill" },
            { id: "hb-text", type: "TextLabel", label: "HealthText", x: 0, y: 0, w: 200, h: 28, props: { backgroundColor: "transparent", text: "75 / 100", textColor: "#ffffff", textSize: 14, fontWeight: "bold" }, parent: "hb-bg" }
        ]
    },
    {
        id: "shop-grid",
        name: "Shop / Inventory",
        category: "roblox",
        description: "ScrollingFrame with UIGridLayout, UICorner, UIStroke, and UIPadding",
        icon: "\uD83D\uDED2",
        canvasSize: { w: 500, h: 450 },
        presetCode: `-- Shop / Inventory Functionality
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local shopItems = {
    { name = "Sword", price = 100, icon = "" },
    { name = "Shield", price = 150, icon = "" },
    { name = "Potion", price = 50, icon = "" },
}

local function buyItem(itemName)
    -- Fire a remote event to the server to handle the purchase
    local buyRemote = ReplicatedStorage:FindFirstChild("BuyItem")
    if buyRemote then
        buyRemote:FireServer(itemName)
    end
end

-- Make each slot's buy button clickable
for i, slot in ipairs(shopFrame:GetChildren()) do
    if slot:IsA("Frame") then
        local buyBtn = slot:FindFirstChild("BuyButton")
        if buyBtn then
            buyBtn.MouseButton1Click:Connect(function()
                buyItem(shopItems[i] and shopItems[i].name or "Unknown")
            end)
        end
    end
end`,
        elements: [
            { id: "shop-frame", type: "ScrollingFrame", label: "ShopFrame", x: 50, y: 30, w: 400, h: 390, props: { backgroundColor: "#1a1a2e", canvasHeight: 600, scrollBarColor: "#6c5ce7", scrollBarThickness: 6 } },
            { id: "shop-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 12 }, parent: "shop-frame" },
            { id: "shop-stroke", type: "UIStroke", label: "UIStroke", x: 0, y: 0, w: 60, h: 18, props: { strokeColor: "#6c5ce7", strokeThickness: 1, strokeTransparency: 0, applyStrokeMode: "Border" }, parent: "shop-frame" },
            { id: "shop-padding", type: "UIPadding", label: "UIPadding", x: 0, y: 0, w: 60, h: 18, props: { paddingTop: 50, paddingBottom: 10, paddingLeft: 15, paddingRight: 15 }, parent: "shop-frame" },
            { id: "shop-grid-layout", type: "UIGridLayout", label: "UIGridLayout", x: 0, y: 0, w: 60, h: 18, props: { cellSizeX: 110, cellSizeY: 140, cellPadding: 12, sortOrder: "LayoutOrder", fillDirection: "Horizontal" }, parent: "shop-frame" },
            { id: "shop-title", type: "TextLabel", label: "ShopTitle", x: 50, y: 35, w: 300, h: 36, props: { backgroundColor: "transparent", text: "Item Shop", textColor: "#ffffff", textSize: 20, fontWeight: "bold" } },
            { id: "shop-slot1", type: "Frame", label: "Slot1", x: 65, y: 80, w: 110, h: 140, props: { backgroundColor: "#2d2d44" } },
            { id: "slot1-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 8 }, parent: "shop-slot1" },
            { id: "slot1-stroke", type: "UIStroke", label: "UIStroke", x: 0, y: 0, w: 60, h: 18, props: { strokeColor: "#444466", strokeThickness: 1, strokeTransparency: 0, applyStrokeMode: "Border" }, parent: "shop-slot1" },
            { id: "slot1-icon", type: "ImageLabel", label: "Slot1Icon", x: 25, y: 10, w: 60, h: 60, props: { backgroundColor: "#3d3d5c" }, parent: "shop-slot1" },
            { id: "slot1-icon-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 8 }, parent: "slot1-icon" },
            { id: "slot1-name", type: "TextLabel", label: "Slot1Name", x: 0, y: 75, w: 110, h: 20, props: { backgroundColor: "transparent", text: "Sword", textColor: "#dddddd", textSize: 12 }, parent: "shop-slot1" },
            { id: "slot1-price", type: "TextLabel", label: "Slot1Price", x: 0, y: 100, w: 110, h: 24, props: { backgroundColor: "transparent", text: "100 Coins", textColor: "#f1c40f", textSize: 13, fontWeight: "bold" }, parent: "shop-slot1" },
            { id: "shop-slot2", type: "Frame", label: "Slot2", x: 190, y: 80, w: 110, h: 140, props: { backgroundColor: "#2d2d44" } },
            { id: "slot2-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 8 }, parent: "shop-slot2" },
            { id: "slot2-icon", type: "ImageLabel", label: "Slot2Icon", x: 25, y: 10, w: 60, h: 60, props: { backgroundColor: "#3d3d5c" }, parent: "shop-slot2" },
            { id: "slot2-icon-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 8 }, parent: "slot2-icon" },
            { id: "slot2-name", type: "TextLabel", label: "Slot2Name", x: 0, y: 75, w: 110, h: 20, props: { backgroundColor: "transparent", text: "Shield", textColor: "#dddddd", textSize: 12 }, parent: "shop-slot2" },
            { id: "slot2-price", type: "TextLabel", label: "Slot2Price", x: 0, y: 100, w: 110, h: 24, props: { backgroundColor: "transparent", text: "150 Coins", textColor: "#f1c40f", textSize: 13, fontWeight: "bold" }, parent: "shop-slot2" },
            { id: "shop-slot3", type: "Frame", label: "Slot3", x: 315, y: 80, w: 110, h: 140, props: { backgroundColor: "#2d2d44" } },
            { id: "slot3-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 8 }, parent: "shop-slot3" },
            { id: "slot3-icon", type: "ImageLabel", label: "Slot3Icon", x: 25, y: 10, w: 60, h: 60, props: { backgroundColor: "#3d3d5c" }, parent: "shop-slot3" },
            { id: "slot3-name", type: "TextLabel", label: "Slot3Name", x: 0, y: 75, w: 110, h: 20, props: { backgroundColor: "transparent", text: "Potion", textColor: "#dddddd", textSize: 12 }, parent: "shop-slot3" },
            { id: "slot3-price", type: "TextLabel", label: "Slot3Price", x: 0, y: 100, w: 110, h: 24, props: { backgroundColor: "transparent", text: "50 Coins", textColor: "#f1c40f", textSize: 13, fontWeight: "bold" }, parent: "shop-slot3" },
            { id: "shop-buy", type: "ImageButton", label: "BuyButton", x: 355, y: 35, w: 80, h: 30, props: { backgroundColor: "#00b894", image: "" } },
            { id: "shop-buy-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 6 }, parent: "shop-buy" }
        ]
    },
    {
        id: "dialog-box",
        name: "Dialog Box",
        category: "roblox",
        description: "Dialog with UICorner, UIStroke, UIGradient buttons, and UIListLayout",
        icon: "\uD83D\uDCAC",
        canvasSize: { w: 500, h: 350 },
        presetCode: `-- Dialog Box Functionality
local TweenService = game:GetService("TweenService")

local function showDialog(titleText, bodyText, onAccept, onDecline)
    title.Text = titleText
    body.Text = bodyText
    overlay.Visible = true
    -- Fade in
    overlay.BackgroundTransparency = 1
    TweenService:Create(overlay, TweenInfo.new(0.3), {BackgroundTransparency = 0.5}):Play()
    dialogFrame.Position = UDim2.new(0.5, 0, 0.6, 0)
    dialogFrame.AnchorPoint = Vector2.new(0.5, 0.5)
    TweenService:Create(dialogFrame, TweenInfo.new(0.3, Enum.EasingStyle.Back), {Position = UDim2.new(0.5, 0, 0.5, 0)}):Play()

    acceptBtn.MouseButton1Click:Connect(function()
        if onAccept then onAccept() end
        overlay.Visible = false
    end)
    declineBtn.MouseButton1Click:Connect(function()
        if onDecline then onDecline() end
        overlay.Visible = false
    end)
end

overlay.Visible = false

-- Example usage:
-- showDialog("Buy Sword?", "This costs 100 coins.", function() print("Bought!") end, function() print("Cancelled") end)`,
        elements: [
            { id: "dlg-overlay", type: "Frame", label: "Overlay", x: 0, y: 0, w: 500, h: 350, props: { backgroundColor: "rgba(0,0,0,0.5)" } },
            { id: "dlg-frame", type: "Frame", label: "DialogFrame", x: 100, y: 60, w: 300, h: 220, props: { backgroundColor: "#1e1e2e" }, parent: "dlg-overlay" },
            { id: "dlg-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 16 }, parent: "dlg-frame" },
            { id: "dlg-stroke", type: "UIStroke", label: "UIStroke", x: 0, y: 0, w: 60, h: 18, props: { strokeColor: "#6c5ce7", strokeThickness: 2, strokeTransparency: 0.3, applyStrokeMode: "Border" }, parent: "dlg-frame" },
            { id: "dlg-padding", type: "UIPadding", label: "UIPadding", x: 0, y: 0, w: 60, h: 18, props: { paddingTop: 20, paddingBottom: 20, paddingLeft: 25, paddingRight: 25 }, parent: "dlg-frame" },
            { id: "dlg-title", type: "TextLabel", label: "Title", x: 0, y: 15, w: 300, h: 30, props: { backgroundColor: "transparent", text: "Confirm Purchase", textColor: "#ffffff", textSize: 18, fontWeight: "bold" }, parent: "dlg-frame" },
            { id: "dlg-body", type: "TextLabel", label: "Body", x: 20, y: 60, w: 260, h: 60, props: { backgroundColor: "transparent", text: "Are you sure you want to buy this item for 500 coins?", textColor: "#aaaaaa", textSize: 14 }, parent: "dlg-frame" },
            { id: "dlg-accept", type: "TextButton", label: "AcceptBtn", x: 20, y: 150, w: 120, h: 40, props: { backgroundColor: "#00b894", text: "Accept", textColor: "#ffffff", textSize: 15, fontWeight: "bold" }, parent: "dlg-frame" },
            { id: "dlg-accept-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 10 }, parent: "dlg-accept" },
            { id: "dlg-accept-gradient", type: "UIGradient", label: "UIGradient", x: 0, y: 0, w: 60, h: 18, props: { gradientColor1: "#00b894", gradientColor2: "#55efc4", gradientRotation: 90 }, parent: "dlg-accept" },
            { id: "dlg-decline", type: "TextButton", label: "DeclineBtn", x: 160, y: 150, w: 120, h: 40, props: { backgroundColor: "#d63031", text: "Decline", textColor: "#ffffff", textSize: 15, fontWeight: "bold" }, parent: "dlg-frame" },
            { id: "dlg-decline-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 10 }, parent: "dlg-decline" }
        ]
    },
    {
        id: "hud-overlay",
        name: "HUD Overlay",
        category: "roblox",
        description: "TopBar with UIListLayout, UIStroke minimap, UICorner on coin icon",
        icon: "\uD83C\uDFAE",
        canvasSize: { w: 550, h: 400 },
        presetCode: `-- HUD Overlay Functionality
local ReplicatedStorage = game:GetService("ReplicatedStorage")

-- Update player name
playerName.Text = player.DisplayName

-- Update coin count from leaderstats
local function updateCoins()
    local leaderstats = player:FindFirstChild("leaderstats")
    if leaderstats then
        local coins = leaderstats:FindFirstChild("Coins")
        if coins then
            coinCount.Text = tostring(coins.Value)
            coins.Changed:Connect(function(newVal)
                coinCount.Text = tostring(newVal)
            end)
        end
    end
end

-- Wait for leaderstats then update
player:WaitForChild("leaderstats")
updateCoins()

-- Minimap camera (if using ViewportFrame)
local function setupMinimap()
    local camera = Instance.new("Camera")
    camera.CFrame = CFrame.new(0, 100, 0) * CFrame.Angles(-math.pi/2, 0, 0)
    minimap.CurrentCamera = camera
end
-- setupMinimap() -- Uncomment to enable`,
        elements: [
            { id: "hud-topbar", type: "Frame", label: "TopBar", x: 0, y: 0, w: 550, h: 50, props: { backgroundColor: "rgba(0,0,0,0.6)" } },
            { id: "hud-topbar-gradient", type: "UIGradient", label: "UIGradient", x: 0, y: 0, w: 60, h: 18, props: { gradientColor1: "#0a0a1a", gradientColor2: "#1a1a2e", gradientRotation: 0 }, parent: "hud-topbar" },
            { id: "hud-name", type: "TextLabel", label: "PlayerName", x: 15, y: 0, w: 150, h: 50, props: { backgroundColor: "transparent", text: "PlayerName", textColor: "#ffffff", textSize: 16, fontWeight: "bold" }, parent: "hud-topbar" },
            { id: "hud-coin-icon", type: "ImageLabel", label: "CoinIcon", x: 440, y: 10, w: 30, h: 30, props: { backgroundColor: "#f1c40f" }, parent: "hud-topbar" },
            { id: "hud-coin-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 15 }, parent: "hud-coin-icon" },
            { id: "hud-coin-text", type: "TextLabel", label: "CoinCount", x: 475, y: 0, w: 60, h: 50, props: { backgroundColor: "transparent", text: "1,250", textColor: "#f1c40f", textSize: 16, fontWeight: "bold" }, parent: "hud-topbar" },
            { id: "hud-minimap", type: "ViewportFrame", label: "Minimap", x: 10, y: 260, w: 130, h: 130, props: { backgroundColor: "#1a1a2e" } },
            { id: "hud-minimap-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 10 }, parent: "hud-minimap" },
            { id: "hud-minimap-stroke", type: "UIStroke", label: "UIStroke", x: 0, y: 0, w: 60, h: 18, props: { strokeColor: "#6c5ce7", strokeThickness: 2, strokeTransparency: 0, applyStrokeMode: "Border" }, parent: "hud-minimap" },
            { id: "hud-minimap-aspect", type: "UIAspectRatioConstraint", label: "UIAspectRatio", x: 0, y: 0, w: 60, h: 18, props: { aspectRatio: 1, aspectType: "FitWithinMaxSize", dominantAxis: "Width" }, parent: "hud-minimap" }
        ]
    },
    {
        id: "main-menu",
        name: "Main Menu",
        category: "roblox",
        description: "Full-screen menu with UIListLayout, UIGradient title, UICorner + UIStroke buttons",
        icon: "\uD83C\uDFAC",
        canvasSize: { w: 500, h: 400 },
        presetCode: `-- Main Menu Functionality
local TweenService = game:GetService("TweenService")
local StarterGui = game:GetService("StarterGui")

-- Disable default Roblox reset button
StarterGui:SetCoreGuiEnabled(Enum.CoreGuiType.All, false)

local function closeMenu()
    local fadeOut = TweenService:Create(menuBackground, TweenInfo.new(0.5), {BackgroundTransparency = 1})
    for _, btn in ipairs(buttonHolder:GetChildren()) do
        if btn:IsA("TextButton") then
            TweenService:Create(btn, TweenInfo.new(0.3), {BackgroundTransparency = 1, TextTransparency = 1}):Play()
        end
    end
    fadeOut:Play()
    fadeOut.Completed:Connect(function()
        screenGui.Enabled = false
        StarterGui:SetCoreGuiEnabled(Enum.CoreGuiType.All, true)
    end)
end

playButton.MouseButton1Click:Connect(function()
    closeMenu()
end)

settingsButton.MouseButton1Click:Connect(function()
    -- Open settings panel
    print("Settings clicked")
end)

creditsButton.MouseButton1Click:Connect(function()
    -- Show credits
    print("Credits clicked")
end)

-- Hover effects
for _, btn in ipairs(buttonHolder:GetChildren()) do
    if btn:IsA("TextButton") then
        btn.MouseEnter:Connect(function()
            TweenService:Create(btn, TweenInfo.new(0.2), {Size = btn.Size + UDim2.new(0, 10, 0, 4)}):Play()
        end)
        btn.MouseLeave:Connect(function()
            TweenService:Create(btn, TweenInfo.new(0.2), {Size = btn.Size - UDim2.new(0, 10, 0, 4)}):Play()
        end)
    end
end`,
        elements: [
            { id: "mm-bg", type: "Frame", label: "MenuBackground", x: 0, y: 0, w: 500, h: 400, props: { backgroundColor: "#0a0a1a" } },
            { id: "mm-bg-gradient", type: "UIGradient", label: "UIGradient", x: 0, y: 0, w: 60, h: 18, props: { gradientColor1: "#0a0a1a", gradientColor2: "#1a1a3e", gradientRotation: 90 }, parent: "mm-bg" },
            { id: "mm-title", type: "TextLabel", label: "GameTitle", x: 0, y: 40, w: 500, h: 60, props: { backgroundColor: "transparent", text: "EPIC GAME", textColor: "#ffffff", textSize: 36, fontWeight: "bold" }, parent: "mm-bg" },
            { id: "mm-btn-holder", type: "Frame", label: "ButtonHolder", x: 150, y: 130, w: 200, h: 220, props: { backgroundColor: "transparent" }, parent: "mm-bg" },
            { id: "mm-btn-layout", type: "UIListLayout", label: "UIListLayout", x: 0, y: 0, w: 60, h: 18, props: { layoutDirection: "Vertical", layoutPadding: 15, horizontalAlignment: "Center", sortOrder: "LayoutOrder" }, parent: "mm-btn-holder" },
            { id: "mm-play", type: "TextButton", label: "PlayButton", x: 0, y: 0, w: 200, h: 50, props: { backgroundColor: "#6c5ce7", text: "PLAY", textColor: "#ffffff", textSize: 18, fontWeight: "bold" }, parent: "mm-btn-holder" },
            { id: "mm-play-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 10 }, parent: "mm-play" },
            { id: "mm-play-gradient", type: "UIGradient", label: "UIGradient", x: 0, y: 0, w: 60, h: 18, props: { gradientColor1: "#6c5ce7", gradientColor2: "#00cec9", gradientRotation: 45 }, parent: "mm-play" },
            { id: "mm-settings", type: "TextButton", label: "SettingsButton", x: 0, y: 65, w: 200, h: 50, props: { backgroundColor: "#2d2d44", text: "Settings", textColor: "#cccccc", textSize: 16 }, parent: "mm-btn-holder" },
            { id: "mm-settings-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 10 }, parent: "mm-settings" },
            { id: "mm-settings-stroke", type: "UIStroke", label: "UIStroke", x: 0, y: 0, w: 60, h: 18, props: { strokeColor: "#444466", strokeThickness: 1, strokeTransparency: 0, applyStrokeMode: "Border" }, parent: "mm-settings" },
            { id: "mm-credits", type: "TextButton", label: "CreditsButton", x: 0, y: 130, w: 200, h: 50, props: { backgroundColor: "#2d2d44", text: "Credits", textColor: "#cccccc", textSize: 16 }, parent: "mm-btn-holder" },
            { id: "mm-credits-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 10 }, parent: "mm-credits" },
            { id: "mm-credits-stroke", type: "UIStroke", label: "UIStroke", x: 0, y: 0, w: 60, h: 18, props: { strokeColor: "#444466", strokeThickness: 1, strokeTransparency: 0, applyStrokeMode: "Border" }, parent: "mm-credits" }
        ]
    },
    {
        id: "notification",
        name: "Notification Popup",
        category: "roblox",
        description: "Notification with UICorner, UIStroke, UIScale, and close TextButton",
        icon: "\uD83D\uDD14",
        canvasSize: { w: 500, h: 300 },
        presetCode: `-- Notification System
local TweenService = game:GetService("TweenService")

notifFrame.Visible = false

local function showNotification(message, duration)
    duration = duration or 4
    notifMessage.Text = message
    notifFrame.Visible = true
    notifFrame.Position = UDim2.new(1, 20, 0, 20)

    -- Slide in from right
    TweenService:Create(notifFrame, TweenInfo.new(0.4, Enum.EasingStyle.Back), {
        Position = UDim2.new(1, -280, 0, 20)
    }):Play()

    -- Auto-dismiss after duration
    task.delay(duration, function()
        if notifFrame.Visible then
            local slideOut = TweenService:Create(notifFrame, TweenInfo.new(0.3), {
                Position = UDim2.new(1, 20, 0, 20)
            })
            slideOut:Play()
            slideOut.Completed:Connect(function()
                notifFrame.Visible = false
            end)
        end
    end)
end

-- Close button
closeBtn.MouseButton1Click:Connect(function()
    notifFrame.Visible = false
end)

-- Example usage:
-- showNotification("You earned a new badge!", 5)`,
        elements: [
            { id: "notif-frame", type: "Frame", label: "NotifFrame", x: 220, y: 20, w: 260, h: 80, props: { backgroundColor: "#1e1e2e" } },
            { id: "notif-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 12 }, parent: "notif-frame" },
            { id: "notif-stroke", type: "UIStroke", label: "UIStroke", x: 0, y: 0, w: 60, h: 18, props: { strokeColor: "#00cec9", strokeThickness: 1, strokeTransparency: 0, applyStrokeMode: "Border" }, parent: "notif-frame" },
            { id: "notif-scale", type: "UIScale", label: "UIScale", x: 0, y: 0, w: 60, h: 18, props: { scale: 1 }, parent: "notif-frame" },
            { id: "notif-icon", type: "ImageLabel", label: "NotifIcon", x: 12, y: 18, w: 44, h: 44, props: { backgroundColor: "#6c5ce7" }, parent: "notif-frame" },
            { id: "notif-icon-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 22 }, parent: "notif-icon" },
            { id: "notif-text", type: "TextLabel", label: "NotifMessage", x: 65, y: 10, w: 160, h: 60, props: { backgroundColor: "transparent", text: "You earned a new badge!", textColor: "#dddddd", textSize: 13 }, parent: "notif-frame" },
            { id: "notif-close", type: "TextButton", label: "CloseBtn", x: 228, y: 8, w: 24, h: 24, props: { backgroundColor: "transparent", text: "X", textColor: "#888888", textSize: 14, fontWeight: "bold" }, parent: "notif-frame" },
            { id: "notif-close-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 12 }, parent: "notif-close" }
        ]
    },

    // ==================== GENERAL UI ====================
    {
        id: "login-form",
        name: "Login Form",
        category: "general",
        description: "Card with UICorner, UIStroke, TextBox inputs, UIGradient submit button",
        icon: "\uD83D\uDD10",
        canvasSize: { w: 500, h: 420 },
        presetCode: `-- Login Form Functionality
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")

local function shakeButton(btn)
    local orig = btn.Position
    for i = 1, 3 do
        TweenService:Create(btn, TweenInfo.new(0.05), {Position = orig + UDim2.new(0, 5, 0, 0)}):Play()
        task.wait(0.05)
        TweenService:Create(btn, TweenInfo.new(0.05), {Position = orig - UDim2.new(0, 5, 0, 0)}):Play()
        task.wait(0.05)
    end
    TweenService:Create(btn, TweenInfo.new(0.05), {Position = orig}):Play()
end

loginButton.MouseButton1Click:Connect(function()
    local username = usernameInput.Text
    local password = passwordInput.Text

    if username == "" or password == "" then
        shakeButton(loginButton)
        return
    end

    loginButton.Text = "Signing in..."
    -- Fire login remote to server
    local loginRemote = ReplicatedStorage:FindFirstChild("LoginRequest")
    if loginRemote then
        local success = loginRemote:InvokeServer(username, password)
        if success then
            loginButton.Text = "Success!"
            task.wait(1)
            screenGui.Enabled = false
        else
            loginButton.Text = "Failed - Try Again"
            shakeButton(loginButton)
            task.wait(2)
            loginButton.Text = "Sign In"
        end
    end
end)

-- Focus effects on TextBoxes
usernameInput.Focused:Connect(function()
    TweenService:Create(usernameInput, TweenInfo.new(0.2), {BackgroundColor3 = Color3.fromRGB(20, 20, 40)}):Play()
end)
usernameInput.FocusLost:Connect(function()
    TweenService:Create(usernameInput, TweenInfo.new(0.2), {BackgroundColor3 = Color3.fromRGB(13, 13, 26)}):Play()
end)`,
        elements: [
            { id: "login-card", type: "Frame", label: "LoginCard", x: 100, y: 30, w: 300, h: 360, props: { backgroundColor: "#1a1a2e" } },
            { id: "login-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 16 }, parent: "login-card" },
            { id: "login-stroke", type: "UIStroke", label: "UIStroke", x: 0, y: 0, w: 60, h: 18, props: { strokeColor: "#333355", strokeThickness: 1, strokeTransparency: 0, applyStrokeMode: "Border" }, parent: "login-card" },
            { id: "login-padding", type: "UIPadding", label: "UIPadding", x: 0, y: 0, w: 60, h: 18, props: { paddingTop: 25, paddingBottom: 25, paddingLeft: 30, paddingRight: 30 }, parent: "login-card" },
            { id: "login-title", type: "TextLabel", label: "LoginTitle", x: 0, y: 20, w: 300, h: 36, props: { backgroundColor: "transparent", text: "Welcome Back", textColor: "#ffffff", textSize: 22, fontWeight: "bold" }, parent: "login-card" },
            { id: "login-user-label", type: "TextLabel", label: "UsernameLabel", x: 30, y: 80, w: 240, h: 20, props: { backgroundColor: "transparent", text: "Username", textColor: "#888888", textSize: 12 }, parent: "login-card" },
            { id: "login-user-input", type: "TextBox", label: "UsernameInput", x: 30, y: 105, w: 240, h: 40, props: { backgroundColor: "#0d0d1a", text: "Enter username...", textColor: "#aaaaaa", textSize: 14, placeholderColor: "#555555", clearTextOnFocus: true }, parent: "login-card" },
            { id: "login-user-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 8 }, parent: "login-user-input" },
            { id: "login-user-stroke", type: "UIStroke", label: "UIStroke", x: 0, y: 0, w: 60, h: 18, props: { strokeColor: "#444466", strokeThickness: 1, strokeTransparency: 0, applyStrokeMode: "Border" }, parent: "login-user-input" },
            { id: "login-pass-label", type: "TextLabel", label: "PasswordLabel", x: 30, y: 160, w: 240, h: 20, props: { backgroundColor: "transparent", text: "Password", textColor: "#888888", textSize: 12 }, parent: "login-card" },
            { id: "login-pass-input", type: "TextBox", label: "PasswordInput", x: 30, y: 185, w: 240, h: 40, props: { backgroundColor: "#0d0d1a", text: "Enter password...", textColor: "#aaaaaa", textSize: 14, placeholderColor: "#555555", clearTextOnFocus: true }, parent: "login-card" },
            { id: "login-pass-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 8 }, parent: "login-pass-input" },
            { id: "login-pass-stroke", type: "UIStroke", label: "UIStroke", x: 0, y: 0, w: 60, h: 18, props: { strokeColor: "#444466", strokeThickness: 1, strokeTransparency: 0, applyStrokeMode: "Border" }, parent: "login-pass-input" },
            { id: "login-submit", type: "TextButton", label: "LoginButton", x: 30, y: 270, w: 240, h: 45, props: { backgroundColor: "#6c5ce7", text: "Sign In", textColor: "#ffffff", textSize: 16, fontWeight: "bold" }, parent: "login-card" },
            { id: "login-submit-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 10 }, parent: "login-submit" },
            { id: "login-submit-gradient", type: "UIGradient", label: "UIGradient", x: 0, y: 0, w: 60, h: 18, props: { gradientColor1: "#6c5ce7", gradientColor2: "#00cec9", gradientRotation: 135 }, parent: "login-submit" }
        ]
    },
    {
        id: "dashboard-card",
        name: "Dashboard Card",
        category: "general",
        description: "Stat cards with UICorner, UIStroke, UIGradient accents, and UIPadding",
        icon: "\uD83D\uDCCA",
        canvasSize: { w: 500, h: 300 },
        presetCode: `-- Dashboard Stats Functionality
local HttpService = game:GetService("HttpService")

local function formatNumber(n)
    if n >= 1000000 then
        return string.format("%.1fM", n / 1000000)
    elseif n >= 1000 then
        return string.format("%.1fK", n / 1000)
    end
    return tostring(n)
end

local function animateNumber(label, targetValue, duration)
    local startValue = 0
    local startTime = tick()
    duration = duration or 1

    local connection
    connection = game:GetService("RunService").Heartbeat:Connect(function()
        local elapsed = tick() - startTime
        local progress = math.min(elapsed / duration, 1)
        -- Ease out
        progress = 1 - (1 - progress) ^ 3
        local current = math.floor(startValue + (targetValue - startValue) * progress)
        label.Text = formatNumber(current)
        if progress >= 1 then
            connection:Disconnect()
        end
    end)
end

-- Animate stats on load
animateNumber(statNumber1, 2847, 1.5)
animateNumber(statNumber2, 14203, 1.5)

-- Search box functionality
searchBox.FocusLost:Connect(function(enterPressed)
    if enterPressed then
        local query = searchBox.Text
        print("Searching for: " .. query)
        -- Add your search logic here
    end
end)`,
        elements: [
            { id: "dash-card1", type: "Frame", label: "StatCard1", x: 20, y: 40, w: 210, h: 120, props: { backgroundColor: "#1a1a2e" } },
            { id: "dash-card1-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 12 }, parent: "dash-card1" },
            { id: "dash-card1-stroke", type: "UIStroke", label: "UIStroke", x: 0, y: 0, w: 60, h: 18, props: { strokeColor: "#2d2d44", strokeThickness: 1, strokeTransparency: 0, applyStrokeMode: "Border" }, parent: "dash-card1" },
            { id: "dash-card1-padding", type: "UIPadding", label: "UIPadding", x: 0, y: 0, w: 60, h: 18, props: { paddingTop: 15, paddingBottom: 15, paddingLeft: 20, paddingRight: 20 }, parent: "dash-card1" },
            { id: "dash-num1", type: "TextLabel", label: "StatNumber1", x: 20, y: 15, w: 170, h: 45, props: { backgroundColor: "transparent", text: "2,847", textColor: "#ffffff", textSize: 32, fontWeight: "bold" }, parent: "dash-card1" },
            { id: "dash-label1", type: "TextLabel", label: "StatLabel1", x: 20, y: 60, w: 170, h: 20, props: { backgroundColor: "transparent", text: "Active Players", textColor: "#888888", textSize: 12 }, parent: "dash-card1" },
            { id: "dash-trend1", type: "TextLabel", label: "StatTrend1", x: 20, y: 85, w: 80, h: 20, props: { backgroundColor: "transparent", text: "+12.5%", textColor: "#00b894", textSize: 13, fontWeight: "bold" }, parent: "dash-card1" },
            { id: "dash-card2", type: "Frame", label: "StatCard2", x: 260, y: 40, w: 210, h: 120, props: { backgroundColor: "#1a1a2e" } },
            { id: "dash-card2-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 12 }, parent: "dash-card2" },
            { id: "dash-card2-stroke", type: "UIStroke", label: "UIStroke", x: 0, y: 0, w: 60, h: 18, props: { strokeColor: "#2d2d44", strokeThickness: 1, strokeTransparency: 0, applyStrokeMode: "Border" }, parent: "dash-card2" },
            { id: "dash-card2-gradient", type: "UIGradient", label: "UIGradient", x: 0, y: 0, w: 60, h: 18, props: { gradientColor1: "#1a1a2e", gradientColor2: "#2d1a3e", gradientRotation: 135 }, parent: "dash-card2" },
            { id: "dash-num2", type: "TextLabel", label: "StatNumber2", x: 20, y: 15, w: 170, h: 45, props: { backgroundColor: "transparent", text: "14,203", textColor: "#ffffff", textSize: 32, fontWeight: "bold" }, parent: "dash-card2" },
            { id: "dash-label2", type: "TextLabel", label: "StatLabel2", x: 20, y: 60, w: 170, h: 20, props: { backgroundColor: "transparent", text: "Total Visits", textColor: "#888888", textSize: 12 }, parent: "dash-card2" },
            { id: "dash-trend2", type: "TextLabel", label: "StatTrend2", x: 20, y: 85, w: 80, h: 20, props: { backgroundColor: "transparent", text: "+8.3%", textColor: "#00b894", textSize: 13, fontWeight: "bold" }, parent: "dash-card2" },
            { id: "dash-search", type: "TextBox", label: "SearchBox", x: 20, y: 200, w: 450, h: 40, props: { backgroundColor: "#12121e", text: "Search players...", textColor: "#666666", textSize: 14, placeholderColor: "#444444", clearTextOnFocus: true } },
            { id: "dash-search-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 8 }, parent: "dash-search" },
            { id: "dash-search-stroke", type: "UIStroke", label: "UIStroke", x: 0, y: 0, w: 60, h: 18, props: { strokeColor: "#333355", strokeThickness: 1, strokeTransparency: 0, applyStrokeMode: "Border" }, parent: "dash-search" }
        ]
    },
    {
        id: "nav-sidebar",
        name: "Navigation Sidebar",
        category: "general",
        description: "Sidebar with UIListLayout, UICorner icons, UIGradient brand, and ImageButtons",
        icon: "\uD83D\uDCCB",
        canvasSize: { w: 500, h: 400 },
        presetCode: `-- Navigation Sidebar Functionality
local TweenService = game:GetService("TweenService")

local pages = {} -- Add your page frames here
local activeItem = nil
local activeColor = Color3.fromRGB(108, 92, 231)
local inactiveColor = Color3.fromRGB(68, 68, 102)

local function selectMenuItem(item)
    -- Deselect previous
    if activeItem then
        TweenService:Create(activeItem, TweenInfo.new(0.2), {BackgroundTransparency = 1}):Play()
        local oldIcon = activeItem:FindFirstChildWhichIsA("ImageButton")
        if oldIcon then
            TweenService:Create(oldIcon, TweenInfo.new(0.2), {BackgroundColor3 = inactiveColor}):Play()
        end
        local oldLabel = activeItem:FindFirstChildWhichIsA("TextLabel")
        if oldLabel then
            TweenService:Create(oldLabel, TweenInfo.new(0.2), {TextColor3 = Color3.fromRGB(136, 136, 136)}):Play()
        end
    end

    -- Select new
    activeItem = item
    TweenService:Create(item, TweenInfo.new(0.2), {BackgroundTransparency = 0.85}):Play()
    local icon = item:FindFirstChildWhichIsA("ImageButton")
    if icon then
        TweenService:Create(icon, TweenInfo.new(0.2), {BackgroundColor3 = activeColor}):Play()
    end
    local label = item:FindFirstChildWhichIsA("TextLabel")
    if label then
        TweenService:Create(label, TweenInfo.new(0.2), {TextColor3 = Color3.fromRGB(255, 255, 255)}):Play()
    end
end

-- Connect menu items
for _, item in ipairs(navContainer:GetChildren()) do
    if item:IsA("Frame") then
        item.InputBegan:Connect(function(input)
            if input.UserInputType == Enum.UserInputType.MouseButton1 then
                selectMenuItem(item)
            end
        end)
    end
end

-- Select first item by default
selectMenuItem(menuItem1)`,
        elements: [
            { id: "sidebar-bg", type: "Frame", label: "SidebarBg", x: 0, y: 0, w: 200, h: 400, props: { backgroundColor: "#12121e" } },
            { id: "sidebar-gradient", type: "UIGradient", label: "UIGradient", x: 0, y: 0, w: 60, h: 18, props: { gradientColor1: "#12121e", gradientColor2: "#1a1a30", gradientRotation: 180 }, parent: "sidebar-bg" },
            { id: "sidebar-brand", type: "TextLabel", label: "BrandLabel", x: 0, y: 15, w: 200, h: 35, props: { backgroundColor: "transparent", text: "MyApp", textColor: "#6c5ce7", textSize: 20, fontWeight: "bold" }, parent: "sidebar-bg" },
            { id: "sidebar-nav", type: "Frame", label: "NavContainer", x: 0, y: 65, w: 200, h: 250, props: { backgroundColor: "transparent" }, parent: "sidebar-bg" },
            { id: "sidebar-nav-layout", type: "UIListLayout", label: "UIListLayout", x: 0, y: 0, w: 60, h: 18, props: { layoutDirection: "Vertical", layoutPadding: 3, horizontalAlignment: "Center", sortOrder: "LayoutOrder" }, parent: "sidebar-nav" },
            { id: "sidebar-item1", type: "Frame", label: "MenuItem1", x: 0, y: 0, w: 200, h: 42, props: { backgroundColor: "rgba(108,92,231,0.15)" }, parent: "sidebar-nav" },
            { id: "sidebar-icon1", type: "ImageButton", label: "Icon1", x: 18, y: 9, w: 24, h: 24, props: { backgroundColor: "#6c5ce7" }, parent: "sidebar-item1" },
            { id: "sidebar-icon1-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 4 }, parent: "sidebar-icon1" },
            { id: "sidebar-label1", type: "TextLabel", label: "Label1", x: 55, y: 0, w: 130, h: 42, props: { backgroundColor: "transparent", text: "Dashboard", textColor: "#ffffff", textSize: 14, fontWeight: "bold" }, parent: "sidebar-item1" },
            { id: "sidebar-item2", type: "Frame", label: "MenuItem2", x: 0, y: 45, w: 200, h: 42, props: { backgroundColor: "transparent" }, parent: "sidebar-nav" },
            { id: "sidebar-icon2", type: "ImageButton", label: "Icon2", x: 18, y: 9, w: 24, h: 24, props: { backgroundColor: "#444466" }, parent: "sidebar-item2" },
            { id: "sidebar-icon2-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 4 }, parent: "sidebar-icon2" },
            { id: "sidebar-label2", type: "TextLabel", label: "Label2", x: 55, y: 0, w: 130, h: 42, props: { backgroundColor: "transparent", text: "Analytics", textColor: "#888888", textSize: 14 }, parent: "sidebar-item2" },
            { id: "sidebar-item3", type: "Frame", label: "MenuItem3", x: 0, y: 90, w: 200, h: 42, props: { backgroundColor: "transparent" }, parent: "sidebar-nav" },
            { id: "sidebar-icon3", type: "ImageButton", label: "Icon3", x: 18, y: 9, w: 24, h: 24, props: { backgroundColor: "#444466" }, parent: "sidebar-item3" },
            { id: "sidebar-icon3-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 4 }, parent: "sidebar-icon3" },
            { id: "sidebar-label3", type: "TextLabel", label: "Label3", x: 55, y: 0, w: 130, h: 42, props: { backgroundColor: "transparent", text: "Settings", textColor: "#888888", textSize: 14 }, parent: "sidebar-item3" },
            { id: "sidebar-item4", type: "Frame", label: "MenuItem4", x: 0, y: 135, w: 200, h: 42, props: { backgroundColor: "transparent" }, parent: "sidebar-nav" },
            { id: "sidebar-icon4", type: "ImageButton", label: "Icon4", x: 18, y: 9, w: 24, h: 24, props: { backgroundColor: "#444466" }, parent: "sidebar-item4" },
            { id: "sidebar-icon4-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 4 }, parent: "sidebar-icon4" },
            { id: "sidebar-label4", type: "TextLabel", label: "Label4", x: 55, y: 0, w: 130, h: 42, props: { backgroundColor: "transparent", text: "Players", textColor: "#888888", textSize: 14 }, parent: "sidebar-item4" }
        ]
    },
    {
        id: "modal-overlay",
        name: "Modal with Overlay",
        category: "general",
        description: "Modal with UICorner, UIStroke, UIPadding, UIGradient delete button, and CanvasGroup",
        icon: "\uD83D\uDDD4\uFE0F",
        canvasSize: { w: 500, h: 400 },
        presetCode: `-- Modal Functionality
local TweenService = game:GetService("TweenService")

backdrop.Visible = false

local function showModal(headerText, bodyText, onConfirm, onCancel)
    modalHeader.Text = headerText or "Are you sure?"
    modalBody.Text = bodyText or "This action cannot be undone."
    backdrop.Visible = true

    -- Fade in backdrop
    backdrop.GroupTransparency = 1
    TweenService:Create(backdrop, TweenInfo.new(0.3), {GroupTransparency = 0}):Play()

    -- Scale in card
    modalCard.Size = UDim2.new(0, 0, 0, 0)
    modalCard.AnchorPoint = Vector2.new(0.5, 0.5)
    modalCard.Position = UDim2.new(0.5, 0, 0.5, 0)
    TweenService:Create(modalCard, TweenInfo.new(0.4, Enum.EasingStyle.Back), {
        Size = UDim2.new(0, 350, 0, 300)
    }):Play()

    local confirmConn, cancelConn

    confirmConn = confirmBtn.MouseButton1Click:Connect(function()
        confirmConn:Disconnect()
        cancelConn:Disconnect()
        if onConfirm then onConfirm() end
        hideModal()
    end)

    cancelConn = cancelBtn.MouseButton1Click:Connect(function()
        confirmConn:Disconnect()
        cancelConn:Disconnect()
        if onCancel then onCancel() end
        hideModal()
    end)
end

local function hideModal()
    local fadeOut = TweenService:Create(backdrop, TweenInfo.new(0.3), {GroupTransparency = 1})
    fadeOut:Play()
    fadeOut.Completed:Connect(function()
        backdrop.Visible = false
    end)
end

-- Example usage:
-- showModal("Delete Account?", "All data will be lost.", function() print("Deleted") end, function() print("Cancelled") end)`,
        elements: [
            { id: "modal-backdrop", type: "CanvasGroup", label: "Backdrop", x: 0, y: 0, w: 500, h: 400, props: { backgroundColor: "rgba(0,0,0,0.6)", groupTransparency: 0 } },
            { id: "modal-card", type: "Frame", label: "ModalCard", x: 75, y: 50, w: 350, h: 300, props: { backgroundColor: "#1a1a2e" }, parent: "modal-backdrop" },
            { id: "modal-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 16 }, parent: "modal-card" },
            { id: "modal-stroke", type: "UIStroke", label: "UIStroke", x: 0, y: 0, w: 60, h: 18, props: { strokeColor: "#333355", strokeThickness: 1, strokeTransparency: 0, applyStrokeMode: "Border" }, parent: "modal-card" },
            { id: "modal-pad", type: "UIPadding", label: "UIPadding", x: 0, y: 0, w: 60, h: 18, props: { paddingTop: 20, paddingBottom: 20, paddingLeft: 30, paddingRight: 30 }, parent: "modal-card" },
            { id: "modal-header", type: "TextLabel", label: "ModalHeader", x: 0, y: 20, w: 350, h: 30, props: { backgroundColor: "transparent", text: "Delete Account?", textColor: "#ffffff", textSize: 20, fontWeight: "bold" }, parent: "modal-card" },
            { id: "modal-divider", type: "Frame", label: "Divider", x: 20, y: 65, w: 310, h: 1, props: { backgroundColor: "#333355" }, parent: "modal-card" },
            { id: "modal-body", type: "TextLabel", label: "ModalBody", x: 25, y: 85, w: 300, h: 80, props: { backgroundColor: "transparent", text: "This action cannot be undone. All your data will be permanently removed.", textColor: "#999999", textSize: 14 }, parent: "modal-card" },
            { id: "modal-cancel", type: "TextButton", label: "CancelBtn", x: 30, y: 230, w: 135, h: 44, props: { backgroundColor: "#2d2d44", text: "Cancel", textColor: "#cccccc", textSize: 15 }, parent: "modal-card" },
            { id: "modal-cancel-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 8 }, parent: "modal-cancel" },
            { id: "modal-cancel-stroke", type: "UIStroke", label: "UIStroke", x: 0, y: 0, w: 60, h: 18, props: { strokeColor: "#444466", strokeThickness: 1, strokeTransparency: 0, applyStrokeMode: "Border" }, parent: "modal-cancel" },
            { id: "modal-confirm", type: "TextButton", label: "ConfirmBtn", x: 185, y: 230, w: 135, h: 44, props: { backgroundColor: "#d63031", text: "Delete", textColor: "#ffffff", textSize: 15, fontWeight: "bold" }, parent: "modal-card" },
            { id: "modal-confirm-corner", type: "UICorner", label: "UICorner", x: 0, y: 0, w: 60, h: 18, props: { cornerRadius: 8 }, parent: "modal-confirm" },
            { id: "modal-confirm-gradient", type: "UIGradient", label: "UIGradient", x: 0, y: 0, w: 60, h: 18, props: { gradientColor1: "#d63031", gradientColor2: "#e17055", gradientRotation: 90 }, parent: "modal-confirm" }
        ]
    }
];
