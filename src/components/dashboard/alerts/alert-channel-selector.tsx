interface AlertChannelSelectorProps {
  channels: {
    whatsapp: boolean;
    website: boolean;
  };
  onChange: (channels: AlertChannelSelectorProps["channels"]) => void;
}

export function AlertChannelSelector({
  channels,
  onChange,
}: AlertChannelSelectorProps) {
  return (
    <fieldset className="alert-form-fieldset alert-channel-fieldset">
      <legend>Canais</legend>
      <div className="alert-channel-options">
        <label>
          <input
            checked={channels.whatsapp}
            onChange={(event) =>
              onChange({ ...channels, whatsapp: event.target.checked })
            }
            type="checkbox"
          />
          WhatsApp
        </label>
        <label>
          <input
            checked={channels.website}
            onChange={(event) =>
              onChange({ ...channels, website: event.target.checked })
            }
            type="checkbox"
          />
          App e site
        </label>
        <label>
          <input checked disabled type="checkbox" />
          SMS (obrigatório)
        </label>
      </div>
    </fieldset>
  );
}
