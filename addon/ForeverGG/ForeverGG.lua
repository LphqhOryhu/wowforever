-- Forever.gg : la commande /fgg affiche, prêt à copier, le texte que le site Forever.gg sait importer :
-- « objets ; statistiques ; niveau ; compétences ; nom ; CLASSE|Faction|Race ».
-- Les objets suivent l'ordre des emplacements du jeu (1 à 19, 0 pour un emplacement vide).
-- Rien n'est envoyé nulle part : le texte ne quitte le jeu que si tu le copies.

ForeverGG = {}

local function skills()
  ExpandSkillHeader(0)
  local out = {}
  for i = 1, GetNumSkillLines() do
    local name, header, _, rank = GetSkillLineInfo(i)
    if not header then out[#out + 1] = name .. "=" .. rank end
  end
  return table.concat(out, ",")
end

function ForeverGG.Export()
  local p = "player"
  local items = {}
  for i = 1, 19 do
    local link = GetInventoryItemLink(p, i)
    items[i] = link and link:match("item:(%d+)") or 0
  end
  -- UnitStat rend d'abord la valeur de base, puis la valeur avec l'équipement : on garde la seconde.
  local stats = {}
  for i = 1, 5 do
    local _, value = UnitStat(p, i)
    stats[i] = value
  end
  stats[6] = GetCritChance()
  stats[7] = GetSpellCritChance(2)
  local base, plus, minus = UnitAttackPower(p)
  stats[8] = base + plus + minus
  stats[9] = GetSpellBonusDamage(2)
  stats[10] = GetSpellBonusHealing()
  local _, class = UnitClass(p)
  return table.concat(items, " ") .. ";" .. table.concat(stats, ",") .. ";" .. UnitLevel(p) .. ";" .. skills()
    .. ";" .. UnitName(p) .. ";" .. class .. "|" .. (UnitFactionGroup(p) or "") .. "|" .. (UnitRace(p) or "")
end

local frame

local function show(text)
  if not frame then
    frame = CreateFrame("Frame", "ForeverGGFrame", UIParent, BackdropTemplateMixin and "BackdropTemplate" or nil)
    frame:SetSize(540, 120)
    frame:SetPoint("CENTER")
    frame:SetFrameStrata("DIALOG")
    frame:EnableMouse(true)
    frame:SetMovable(true)
    frame:RegisterForDrag("LeftButton")
    frame:SetScript("OnDragStart", frame.StartMoving)
    frame:SetScript("OnDragStop", frame.StopMovingOrSizing)
    if frame.SetBackdrop then
      frame:SetBackdrop({
        bgFile = "Interface\\DialogFrame\\UI-DialogBox-Background",
        edgeFile = "Interface\\DialogFrame\\UI-DialogBox-Border",
        tile = true, tileSize = 32, edgeSize = 32,
        insets = { left = 11, right = 12, top = 12, bottom = 11 },
      })
    end
    local title = frame:CreateFontString(nil, "OVERLAY", "GameFontNormal")
    title:SetPoint("TOP", 0, -20)
    title:SetText("Forever.gg : Ctrl+C, puis colle le texte sur le site")
    local box = CreateFrame("EditBox", nil, frame, "InputBoxTemplate")
    box:SetSize(480, 24)
    box:SetPoint("CENTER", 0, -4)
    box:SetAutoFocus(true)
    box:SetMaxLetters(0)
    box:SetScript("OnEscapePressed", function() frame:Hide() end)
    box:SetScript("OnEnterPressed", function() frame:Hide() end)
    -- Le texte ne se modifie pas : une frappe le remet tel quel, sélectionné.
    box:SetScript("OnTextChanged", function(self, byUser)
      if byUser then
        self:SetText(frame.text)
        self:HighlightText()
      end
    end)
    local close = CreateFrame("Button", nil, frame, "UIPanelCloseButton")
    close:SetPoint("TOPRIGHT", -6, -6)
    frame.box = box
    tinsert(UISpecialFrames, "ForeverGGFrame") -- Échap ferme la fenêtre
  end
  frame.text = text
  frame:Show()
  frame.box:SetText(text)
  frame.box:SetFocus()
  frame.box:HighlightText()
end

SLASH_FOREVERGG1 = "/fgg"
SLASH_FOREVERGG2 = "/forevergg"
SlashCmdList.FOREVERGG = function()
  show(ForeverGG.Export())
end
