using System.Globalization;
using System.Text.RegularExpressions;
using EduTrack.API.Models.DTOs.Management;

namespace EduTrack.API.Services.Management;

public static class CenterSettingPolicy
{
    public const string BillingCycle = "Monthly";
    public static readonly string[] EditableKeys = ["center_name", "center_hotline", "center_email", "center_address", "tuition_due_day"];
    public static readonly string[] ReadableKeys = [.. EditableKeys, "tuition_cycle"];

    public static IReadOnlyList<(string Key, string Value)> Validate(IReadOnlyList<CenterSettingValueInputDto> changes)
    {
        if (changes == null || changes.Count is < 1 or > 5) throw new ArgumentException("Provide between 1 and 5 editable settings.");
        var keys = new HashSet<string>(StringComparer.Ordinal);
        var result = new List<(string, string)>();
        foreach (var item in changes)
        {
            if (item == null) throw new ArgumentException("Invalid setting entry.");
            var key = item.SettingKey?.Trim().ToLowerInvariant() ?? "";
            if (!EditableKeys.Contains(key)) throw new ArgumentException(key == "tuition_cycle"
                ? "Billing cycle is fixed to Monthly and cannot be configured."
                : $"Unsupported setting: {key}.");
            if (!keys.Add(key)) throw new ArgumentException($"Duplicate setting: {key}.");
            if (item.SettingValue?.Length > 1000) throw new ArgumentException($"Setting value must be at most 1000 characters: {key}.");
            var value = item.SettingValue?.Trim() ?? "";
            if (key == "center_name" && value.Length == 0) throw new ArgumentException("Center Name is required.");
            if (key == "center_email" && value.Length > 0 && !Regex.IsMatch(value, @"^[^\s@]+@[^\s@]+\.[^\s@]+$"))
                throw new ArgumentException("Please enter a valid email address.");
            if (key == "tuition_due_day" && (!int.TryParse(value, NumberStyles.None, CultureInfo.InvariantCulture, out var day) || day is < 1 or > 31))
                throw new ArgumentException("Payment Due Day must be an integer from 1 to 31.");
            result.Add((key, value));
        }
        return result;
    }
}
