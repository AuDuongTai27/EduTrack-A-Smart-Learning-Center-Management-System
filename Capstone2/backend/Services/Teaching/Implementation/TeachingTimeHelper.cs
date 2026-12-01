using System;
using System.Globalization;

namespace EduTrack.API.Services.Teaching.Implementation
{
    /// <summary>
    /// Converts stored UTC timestamps to Vietnam time (UTC+7) for display and
    /// emits explicit 'Z' UTC ISO-8601 strings so browser clients parse local time accurately.
    /// </summary>
    internal static class TeachingTimeHelper
    {
        public static DateTime NormalizeUtc(DateTime value) =>
            value.Kind == DateTimeKind.Local
                ? value.ToUniversalTime()
                : DateTime.SpecifyKind(value, DateTimeKind.Utc);

        public static DateTime VietnamNow() => DateTime.UtcNow.AddHours(7);

        public static DateTime ToVietnamTime(DateTime utcValue) =>
            NormalizeUtc(utcValue).AddHours(7);

        public static string FormatVietnamDateTime(DateTime utcValue) =>
            ToVietnamTime(utcValue).ToString("dd/MM/yyyy HH:mm", CultureInfo.InvariantCulture);

        public static string FormatVietnamDate(DateTime utcValue) =>
            ToVietnamTime(utcValue).ToString("dd/MM/yyyy", CultureInfo.InvariantCulture);

        public static string ToUtcIsoString(DateTime utcValue) =>
            NormalizeUtc(utcValue).ToString("yyyy-MM-ddTHH:mm:ss'Z'", CultureInfo.InvariantCulture);
    }
}
