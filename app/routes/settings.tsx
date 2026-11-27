import { useT } from "@agent-native/core/client/i18n";
import { useSetPageTitle } from "@agent-native/toolkit/app-shell";
import {
  AccountSettingsCard,
  SettingsTabsPage,
  useAgentSettingsTabs,
  type SettingsTabItem,
} from "@agent-native/toolkit/app/settings";
import { IconBrandWhatsapp } from "@tabler/icons-react";

import { APP_TITLE } from "@/lib/app-config";

import changelog from "../../CHANGELOG.md?raw";

export function meta() {
  return [{ title: `Settings - ${APP_TITLE}` }];
}

// Chat has no app rows here: core Preferences owns the interface language.
export default function SettingsRoute() {
  const t = useT();
  const agentSettingsTabs = useAgentSettingsTabs();
  useSetPageTitle(t("settings.title"));

  const extraTabs: SettingsTabItem[] = [
    ...(agentSettingsTabs ?? []),
    {
      id: "whatsapp-web",
      label: "WhatsApp Web",
      icon: IconBrandWhatsapp,
      href: "/settings/whatsapp-web",
      content: null,
      keywords: "whatsapp unofficial qr linked device baileys",
    },
  ];

  return (
    <SettingsTabsPage
      account={<AccountSettingsCard />}
      extraTabs={extraTabs}
      whatsNewMarkdown={changelog}
    />
  );
}
