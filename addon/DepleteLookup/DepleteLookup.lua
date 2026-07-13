--[[
DepleteLookup — copy deplete.info scouting URLs from inside WoW.

Right-click a Group Finder applicant / search result, or a party / raid /
target unit frame → "Copy Deplete URL" → a popup with the URL pre-selected
(Ctrl+C to copy, Enter/Escape to close).

URL shape: <base>/<region>/<realm-slug>/<Name>
  - the web app lowercases the name itself; we pass it verbatim
  - realm slugs follow the WCL convention: lowercase, apostrophes/periods
    dropped, spaces → dashes (plus known oddballs in SLUG_OVERRIDES)

Slash commands:
  /deplete Name-Realm     copy the URL for any player by hand
  /deplete url <base>     override the site base URL (persisted); no arg resets
  /deplete                help
]]

local ADDON = ...
local DEFAULT_BASE = "https://deplete.info"

DepleteLookupDB = DepleteLookupDB or {}

local function base()
  return DepleteLookupDB.baseUrl or DEFAULT_BASE
end

-- region from the player's own realm; CN has no deployment → us
local REGIONS = { [1] = "us", [2] = "kr", [3] = "eu", [4] = "tw", [5] = "us" }
local function region()
  return REGIONS[GetCurrentRegion()] or "eu"
end

-- realms whose API slug doesn't follow from their display name mechanically
local SLUG_OVERRIDES = {
  ["Pozzo dell'Eternità"] = "pozzo-delleternita",
}

local function realmSlug(realmName)
  if not realmName or realmName == "" then
    realmName = GetNormalizedRealmName() and GetRealmName() or ""
  end
  local override = SLUG_OVERRIDES[realmName]
  if override then return override end
  local slug = realmName:lower()
  slug = slug:gsub("['’%.]", "")
  slug = slug:gsub("%s+", "-")
  return slug
end

local function buildUrl(name, realmName)
  if not name or name == "" then return nil end
  return ("%s/%s/%s/%s"):format(base(), region(), realmSlug(realmName), name)
end

-- "Name-Realm Name" (server form) → url; realmless names use the player's realm
local function urlFromFullName(fullName)
  if not fullName then return nil end
  local name, realm = fullName:match("^([^-]+)-?(.*)$")
  if realm and realm ~= "" then
    -- server realm names arrive squashed ("TwistingNether") or display-form;
    -- un-squash CamelCase into spaces before slugging
    realm = realm:gsub("(%l)(%u)", "%1 %2")
  else
    realm = GetRealmName()
  end
  return buildUrl(name, realm)
end

-- popup with the URL pre-selected: Ctrl+C is the only reliable "copy" in-game
StaticPopupDialogs["DEPLETE_COPY_URL"] = {
  text = "Deplete — press Ctrl+C to copy",
  button2 = CLOSE,
  hasEditBox = true,
  editBoxWidth = 280,
  timeout = 0,
  whileDead = true,
  hideOnEscape = true,
  preferredIndex = 3, -- avoid tainting the default popup slots
  OnShow = function(self)
    self.editBox:SetText(self.data or "")
    self.editBox:HighlightText()
    self.editBox:SetFocus()
  end,
  EditBoxOnEnterPressed = function(self) self:GetParent():Hide() end,
  EditBoxOnEscapePressed = function(self) self:GetParent():Hide() end,
  EditBoxOnTextChanged = function(self)
    -- keep the URL intact if the user types over it accidentally
    if self:GetText() ~= self:GetParent().data then
      self:SetText(self:GetParent().data or "")
      self:HighlightText()
    end
  end,
}

local function showUrl(url)
  if url then StaticPopup_Show("DEPLETE_COPY_URL", nil, nil, url) end
end

-- ---------------------------------------------------------------- menus ----

local function addMenuEntry(_, rootDescription, fullNameGetter)
  rootDescription:CreateDivider()
  rootDescription:CreateButton("Copy Deplete URL", function()
    showUrl(urlFromFullName(fullNameGetter()))
  end)
end

local function setupMenus()
  if not Menu or not Menu.ModifyMenu then return end -- pre-11.0 client

  -- unit frames: party / raid / target / focus / player
  local unitTags = {
    "MENU_UNIT_PLAYER", "MENU_UNIT_PARTY", "MENU_UNIT_RAID_PLAYER",
    "MENU_UNIT_TARGET", "MENU_UNIT_FOCUS", "MENU_UNIT_ENEMY_PLAYER",
  }
  for _, tag in ipairs(unitTags) do
    Menu.ModifyMenu(tag, function(owner, rootDescription, contextData)
      local unit = contextData and contextData.unit
      if not unit or not UnitIsPlayer(unit) then return end
      addMenuEntry(owner, rootDescription, function()
        return GetUnitName(unit, true)
      end)
    end)
  end

  -- Group Finder: applicants to YOUR listing
  Menu.ModifyMenu("MENU_LFG_FRAME_MEMBER_APPLY", function(owner, rootDescription, contextData)
    if not contextData or not contextData.applicantID then return end
    addMenuEntry(owner, rootDescription, function()
      local info = C_LFGList.GetApplicantMemberInfo(contextData.applicantID, contextData.memberIdx or 1)
      return info and info.name
    end)
  end)

  -- Group Finder: search results (copy the leader)
  Menu.ModifyMenu("MENU_LFG_FRAME_SEARCH_ENTRY", function(owner, rootDescription, contextData)
    if not contextData or not contextData.resultID then return end
    addMenuEntry(owner, rootDescription, function()
      local info = C_LFGList.GetSearchResultInfo(contextData.resultID)
      return info and info.leaderName
    end)
  end)
end

-- ---------------------------------------------------------------- slash ----

SLASH_DEPLETE1 = "/deplete"
SlashCmdList.DEPLETE = function(msg)
  msg = (msg or ""):gsub("^%s+", ""):gsub("%s+$", "")
  local cmd, rest = msg:match("^(%S*)%s*(.-)$")
  if cmd == "url" then
    if rest == "" then
      DepleteLookupDB.baseUrl = nil
      print("|cffe8b64aDeplete|r: base URL reset to " .. DEFAULT_BASE)
    else
      DepleteLookupDB.baseUrl = rest:gsub("/+$", "")
      print("|cffe8b64aDeplete|r: base URL set to " .. DepleteLookupDB.baseUrl)
    end
  elseif cmd ~= "" then
    showUrl(urlFromFullName(cmd))
  else
    print("|cffe8b64aDeplete|r — know before you invite:")
    print("  /deplete Name-Realm — copy a scouting URL")
    print("  /deplete url <base> — override the site URL (no arg = reset)")
    print("  Or right-click Group Finder applicants / unit frames.")
  end
end

-- ------------------------------------------------------------------ init ----

local f = CreateFrame("Frame")
f:RegisterEvent("ADDON_LOADED")
f:SetScript("OnEvent", function(self, _, name)
  if name ~= ADDON then return end
  self:UnregisterEvent("ADDON_LOADED")
  setupMenus()
end)
