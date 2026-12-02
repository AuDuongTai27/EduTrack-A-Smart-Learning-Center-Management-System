using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using EduTrack.API.Controllers.Queries;
using EduTrack.API.Helpers.Auth;
using EduTrack.API.Models.DTOs.Auth;
using EduTrack.API.Models.DTOs.Management;
using EduTrack.API.Models.EF;
using EduTrack.API.Models.Entities;
using EduTrack.API.Repositories.Implementation;
using EduTrack.API.Repositories.Interfaces;
using EduTrack.API.Services.Implementation;
using EduTrack.API.Services.Interfaces;
using EduTrack.API.Services.Management;
using EduTrack.API.Services.Management.Implementation;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using MySqlConnector;

var checks = 0;
void Check(bool ok, string label) { if (!ok) throw new Exception("FAIL " + label); checks++; Console.WriteLine("PASS " + label); }
CenterSettingValueInputDto Change(string key, string? value) => new() {SettingKey=key, SettingValue=value};
void Invalid(params CenterSettingValueInputDto[] changes) {
    try { CenterSettingPolicy.Validate(changes); throw new Exception("Expected validation rejection"); }
    catch (ArgumentException) { Check(true, "Invalid setting rejected: " + string.Join(",",changes.Select(x=>x?.SettingKey))); }
}
foreach (var day in Enumerable.Range(1,31)) Check(CenterSettingPolicy.Validate([Change("tuition_due_day",day.ToString())]).Single().Value==day.ToString(), "Due day " + day);
foreach (var day in new[] {"", "0", "32", "1.5", "-1", "+1", "1e1", "abc"}) Invalid(Change("tuition_due_day",day));
foreach (var key in new[] {"academic_year","default_class_status","operating_grades","tuition_reminder_enabled","absence_alert_enabled","grade_notification_enabled","currency","ai_evaluation_enabled","unknown","tuition_cycle"}) Invalid(Change(key,"Monthly"));
Invalid(Change("center_name"," "));Invalid(Change("center_email","bad@"));Invalid(Change("center_address",new string('x',1001)));
Invalid(Change("center_name","A"),Change(" CENTER_NAME ","B"));Invalid();
Check(CenterSettingPolicy.Validate([Change(" CENTER_NAME ","  Real Name  "),Change("center_email"," ")]).First()==("center_name","Real Name"),"Trim text and allow blank optional email");
Check(CenterSettingPolicy.BillingCycle=="Monthly","Monthly policy is fixed");
if (!args.Contains("--mysql")) { Console.WriteLine($"{checks} offline settings checks passed; relational/HTTP checks require --mysql on the isolated KAN-125 server."); return; }

var cs=new MySqlConnectionStringBuilder {Server="127.0.0.1",Port=33308,UserID="root",Password="",Pooling=false,SslMode=MySqlSslMode.Disabled};
await using(var probe=new MySqlConnection(cs.ConnectionString)) {
    await probe.OpenAsync();await using var command=new MySqlCommand("SELECT @@port, @@datadir",probe);await using var reader=await command.ExecuteReaderAsync();await reader.ReadAsync();
    if(reader.GetInt32(0)!=33308 || !reader.GetString(1).Replace('\\','/').Contains("/tmp/kan125/edutrack-enrollment-mysql-"))throw new Exception("Refusing writes outside the isolated KAN-125 server");
}
cs.Database="kan125_settings_"+Guid.NewGuid().ToString("N");
EduTrackDbContext Db()=>new(new DbContextOptionsBuilder<EduTrackDbContext>().UseMySql(cs.ConnectionString,new MySqlServerVersion(new Version(8,0,44))).Options);
CenterSettingService Settings(EduTrackDbContext db)=>new(new CenterSettingRepository(db),db);
async Task Save(params CenterSettingValueInputDto[] changes) {await using var db=Db();await Settings(db).SaveSettingsAsync(changes,7101);}
async Task<string> Values() {await using var db=Db();return JsonSerializer.Serialize(await db.CenterSettings.AsNoTracking().OrderBy(s=>s.SettingId).Select(s=>new{s.SettingKey,s.SettingValue,s.UpdatedBy}).ToListAsync());}
try {
    await using(var db=Db()) {
        await db.Database.EnsureCreatedAsync();
        var roles=new[]{"center_manager","admin_staff","teacher","teaching_assistant","student","parent"};
        foreach(var (role,index) in roles.Select((r,i)=>(r,i))) {
            db.Roles.Add(new Role {RoleId=7101+index,RoleName=role});
            db.Users.Add(new User {UserId=7101+index,UserCode="SETTINGS_"+index,FullName="Synthetic "+role,PasswordHash="fixture",Status="active",UserRoles=[new UserRole{RoleId=7101+index}]});
        }
        db.Grades.Add(new Grade {GradeId=7101,GradeName="Synthetic Settings Grade"});
        db.Subjects.Add(new Subject {SubjectId=7101,SubjectCode="SETTINGS",SubjectName="Synthetic Subject"});
        db.Classes.Add(new Class {ClassId=7101,ClassName="Synthetic Class",GradeId=7101,SubjectId=7101,StartDate=new(2025,1,1),Status="active",TuitionFee=1000000});
        db.StudentClasses.Add(new StudentClass {StudentId=7105,ClassId=7101,EnrolledDate=new(2025,1,1),Status="active"});
        db.CenterSettings.AddRange(new CenterSetting{SettingKey="center_name",SettingValue="Before"},new CenterSetting{SettingKey="tuition_due_day",SettingValue="10"},new CenterSetting{SettingKey="academic_year",SettingValue="Historical"},new CenterSetting{SettingKey="currency",SettingValue="VND"},new CenterSetting{SettingKey="ai_evaluation_enabled",SettingValue="true"});
        await db.SaveChangesAsync();
        db.TuitionInvoices.Add(new TuitionInvoice{StudentId=7105,ClassId=7101,PeriodYear=2026,PeriodMonth=1,AmountDue=123456,DueDate=new(2026,1,9),Status="unpaid"});await db.SaveChangesAsync();
        db.Payments.Add(new Payment{InvoiceId=(await db.TuitionInvoices.SingleAsync()).InvoiceId,Amount=1000,TransactionCode="HISTORICAL",PaidAt=new(2026,1,5)});await db.SaveChangesAsync();
    }
    async Task<string> Financials() {await using var db=Db();return JsonSerializer.Serialize(new {Invoices=await db.TuitionInvoices.AsNoTracking().OrderBy(i=>i.InvoiceId).Select(i=>new{i.InvoiceId,i.AmountDue,i.DueDate,i.Status}).ToListAsync(),Payments=await db.Payments.AsNoTracking().OrderBy(p=>p.PaymentId).Select(p=>new{p.PaymentId,p.Amount,p.TransactionCode,p.PaidAt}).ToListAsync()});}
    var originalFinancials=await Financials();
    GenerateTuitionDto Request(int year,int month,string? token=null)=>new(){Mode="class",GradeId=7101,ClassId=7101,PeriodYear=(short)year,PeriodMonth=(byte)month,PreviewToken=token};
    async Task<GenerationPreview> Preview(int year,int month){await using var db=Db();return await new TuitionGenerationService(db).Preview(Request(year,month));}
    var stale=await Preview(2027,2);await Save(Change("tuition_due_day","31"));
    foreach(var (year,month,day) in new[]{(2027,2,28),(2027,4,30),(2028,2,29)})Check((await Preview(year,month)).DueDate==new DateTime(year,month,day),$"Selected billing period clamps {year}-{month} to {day}");
    await using(var db=Db()) {
        try {await new TuitionGenerationService(db).Confirm(Request(2027,2,stale.PreviewToken));throw new Exception("Expected stale preview rejection");}
        catch(InvalidOperationException) {Check(await db.TuitionInvoices.CountAsync()==1,"Due-day update invalidates stale preview without writes");}
    }
    Check(await Financials()==originalFinancials,"Settings preserve previously issued invoice, deadline, balance and payment/receipt record");
    var current=await Preview(2027,2);
    await using(var db=Db())Check((await new TuitionGenerationService(db).Confirm(Request(2027,2,current.PreviewToken))).Created==1,"Current monthly Preview/Confirm still creates enrollment invoice");
    var beforeInvalid=await Values();
    try {await Save(Change("center_name","Partial"),Change("academic_year","Rejected"));throw new Exception("Expected validation rejection");}catch(ArgumentException){Check(await Values()==beforeInvalid,"Invalid batch persists no partial changes");}
    await using(var db=Db())await db.Database.ExecuteSqlRawAsync("CREATE TRIGGER kan125_fail_email BEFORE INSERT ON center_settings FOR EACH ROW BEGIN IF NEW.setting_key = 'center_email' THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Synthetic rollback'; END IF; END");
    try {await Save(Change("center_name","Must roll back"),Change("center_email","valid@example.com"));throw new Exception("Expected storage rejection");}catch(DbUpdateException){Check(await Values()==beforeInvalid,"Database failure rolls back complete bulk save");}
    await using(var db=Db())await db.Database.ExecuteSqlRawAsync("DROP TRIGGER kan125_fail_email");

    var builder=WebApplication.CreateBuilder();builder.Logging.ClearProviders();builder.WebHost.UseUrls("http://127.0.0.1:0");
    builder.Configuration["Jwt:SecretKey"]="isolated-settings-authentication-test-secret-only";
    builder.Services.AddDbContext<EduTrackDbContext>(o=>o.UseMySql(cs.ConnectionString,new MySqlServerVersion(new Version(8,0,44))));
    builder.Services.AddScoped<ICenterSettingRepository,CenterSettingRepository>();builder.Services.AddScoped<ICenterSettingService,CenterSettingService>();
    builder.Services.AddAuthentication("Bearer").AddScheme<AuthenticationSchemeOptions,JwtAuthenticationHandler>("Bearer",null);builder.Services.AddAuthorization();
    builder.Services.AddControllers().AddApplicationPart(typeof(CenterSettingsController).Assembly);
    await using var app=builder.Build();app.UseAuthentication();app.UseAuthorization();app.MapControllers();await app.StartAsync();
    using var http=new HttpClient{BaseAddress=new Uri(app.Services.GetRequiredService<IServer>().Features.Get<IServerAddressesFeature>()!.Addresses.Single())};
    string Token(int id,string role)=>JwtAuthHelper.GenerateToken(new AuthUserDto{UserId=id,FullName="Synthetic",UserCode="SETTINGS",Roles=[role],PrimaryRole=role,Status="active"},builder.Configuration["Jwt:SecretKey"]!);
    async Task<HttpResponseMessage> Send(string? token,HttpMethod method,string path,object? body=null) {using var request=new HttpRequestMessage(method,path);if(token!=null)request.Headers.Authorization=new AuthenticationHeaderValue("Bearer",token);if(body!=null)request.Content=JsonContent.Create(body);return await http.SendAsync(request);}
    var payload=new{settings=new[]{Change("center_name","  Confirmed Name  "),Change("center_address","  Confirmed Address  ")},updatedBy=7102};
    using(var response=await Send(null,HttpMethod.Put,"/api/centersettings/bulk",payload))Check(response.StatusCode==HttpStatusCode.Unauthorized,"Anonymous mutation rejected");
    foreach(var (id,role) in new[]{(7102,"admin_staff"),(7103,"teacher"),(7104,"teaching_assistant"),(7105,"student"),(7106,"parent")}) {
        using var response=await Send(Token(id,role),HttpMethod.Put,"/api/centersettings/bulk",payload);Check(response.StatusCode==HttpStatusCode.Forbidden,role+" mutation rejected");
        using var read=await Send(Token(id,role),HttpMethod.Get,"/api/centersettings/management");Check(read.StatusCode==HttpStatusCode.Forbidden,role+" private settings read rejected");
    }
    var manager=Token(7101,"center_manager");
    foreach(var key in new[]{"academic_year","default_class_status","operating_grades","tuition_reminder_enabled","absence_alert_enabled","grade_notification_enabled","tuition_cycle","currency"}) {
        using var response=await Send(manager,HttpMethod.Put,"/api/centersettings/bulk",new{settings=new[]{Change(key,"Quarterly")}});Check(response.StatusCode==HttpStatusCode.BadRequest,"HTTP 400 for unsupported mutation "+key);
    }
    foreach(var item in new[]{Change("center_name"," "),Change("center_email","bad"),Change("tuition_due_day","32")}) {
        using var response=await Send(manager,HttpMethod.Put,"/api/centersettings/bulk",new{settings=new[]{item}});Check(response.StatusCode==HttpStatusCode.BadRequest,"HTTP 400 validation, not 500: "+item.SettingKey);
    }
    using(var response=await Send(manager,HttpMethod.Put,"/api/centersettings/bulk",payload))Check(response.StatusCode==HttpStatusCode.OK,"Center Manager bulk save confirmed");
    await using(var db=Db()) {
        var updated=await db.CenterSettings.Where(s=>s.SettingKey=="center_name"||s.SettingKey=="center_address").ToListAsync();
        Check(updated.All(s=>s.UpdatedBy==7101)&&updated.Single(s=>s.SettingKey=="center_name").SettingValue=="Confirmed Name","Authenticated updater persisted, client ID ignored, text trimmed");
        Check(await db.CenterSettings.AnyAsync(s=>s.SettingKey=="academic_year"&&s.SettingValue=="Historical")&&await db.CenterSettings.AnyAsync(s=>s.SettingKey=="currency"&&s.SettingValue=="VND")&&await db.CenterSettings.AnyAsync(s=>s.SettingKey=="ai_evaluation_enabled"&&s.SettingValue=="true"),"Retired and unrelated historical settings retained");
    }
    using(var response=await Send(null,HttpMethod.Get,"/api/centersettings")) {
        var data=JsonDocument.Parse(await response.Content.ReadAsStringAsync()).RootElement;
        Check(response.StatusCode==HttpStatusCode.OK&&data.GetArrayLength()==1&&data[0].GetProperty("settingKey").GetString()=="center_name"&&!data[0].TryGetProperty("updatedBy",out _)&&!data[0].TryGetProperty("updaterName",out _),"Anonymous shared-layout reads expose center name only, without updater identity");
    }
    int privateId;await using(var db=Db())privateId=(await db.CenterSettings.SingleAsync(s=>s.SettingKey=="ai_evaluation_enabled")).SettingId;
    using(var response=await Send(null,HttpMethod.Get,"/api/centersettings/"+privateId))Check(response.StatusCode==HttpStatusCode.NotFound,"Anonymous ID lookup cannot disclose private keys");
    using(var response=await Send(manager,HttpMethod.Get,"/api/centersettings/management")) {
        var data=await response.Content.ReadFromJsonAsync<List<EduTrack.API.Models.DTOs.CenterSettingDto>>();
        Check(response.StatusCode==HttpStatusCode.OK&&data!.All(s=>CenterSettingPolicy.ReadableKeys.Contains(s.SettingKey)),"Management reads contain supported settings only");
    }
    await app.StopAsync();Console.WriteLine($"{checks} settings policy, relational and real JWT HTTP checks passed.");
} finally { await using var cleanup=Db();await cleanup.Database.EnsureDeletedAsync(); }
