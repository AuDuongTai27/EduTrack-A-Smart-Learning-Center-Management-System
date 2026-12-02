using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using ClosedXML.Excel;
using EduTrack.API.Controllers.Management;
using EduTrack.API.Helpers.Auth;
using EduTrack.API.Models.DTOs.Auth;
using EduTrack.API.Models.EF;
using EduTrack.API.Models.Entities;
using EduTrack.API.Services.Reports;
using EduTrack.API.Services.Reports.Implementation;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using MySqlConnector;

var count = 0;
void Check(bool value, string label) { if (!value) throw new Exception("FAIL " + label); count++; Console.WriteLine("PASS " + label); }
var output = Path.GetFullPath("tmp/reports"); Directory.CreateDirectory(output);
var clock = new FixedClock();
if (!args.Contains("--mysql")) { Console.WriteLine("Use --mysql with an isolated report MySQL on port 33309. Never point this suite at development."); return; }
var cs = new MySqlConnectionStringBuilder { Server="127.0.0.1",Port=33309,UserID="root",Password="",Pooling=false,SslMode=MySqlSslMode.Disabled };
await using (var probe = new MySqlConnection(cs.ConnectionString)) {
    await probe.OpenAsync(); await using var cmd = new MySqlCommand("SELECT @@port, @@datadir",probe); await using var reader = await cmd.ExecuteReaderAsync(); await reader.ReadAsync();
    if (reader.GetInt32(0) != 33309 || !reader.GetString(1).Replace('\\','/').Contains("/tmp/reports/edutrack-report-mysql-")) throw new Exception("Refusing fixture writes: isolated report server required");
}
cs.Database = "kan123_reports_" + Guid.NewGuid().ToString("N");
EduTrackDbContext Db() => new(new DbContextOptionsBuilder<EduTrackDbContext>().UseMySql(cs.ConnectionString,new MySqlServerVersion(new Version(8,0,44))).Options);
async Task<ReportData> Read(string category, ReportFilter? filter = null) { await using var db=Db(); var result=await new ReportReadService(db,clock).Read(category,filter??new()); Check(!db.ChangeTracker.HasChanges() && !db.ChangeTracker.Entries().Any(),category+" read tracks no business entities"); return result; }
decimal Metric(ReportData d,string key) => d.Metrics.Single(m=>m.Label==key).Value;
try {
    await using(var db=Db()) {
        await db.Database.EnsureCreatedAsync(); // Only the identity-checked disposable fixture schema. No migrations.
        foreach(var (name,index) in new[]{"center_manager","admin_staff","teacher","teaching_assistant","student","parent"}.Select((r,i)=>(r,i))) db.Roles.Add(new Role{RoleId=index+1,RoleName=name});
        db.Grades.AddRange(new Grade{GradeId=70,GradeName="Historical Grade",Status="inactive"},new Grade{GradeId=80,GradeName="Grade Eight"});
        db.Subjects.AddRange(new Subject{SubjectId=1,SubjectCode="M",SubjectName="Historical Math",Status="inactive"},new Subject{SubjectId=2,SubjectCode="E",SubjectName="English"});
        User U(int id,string status,string name, params int[] roles) => new(){UserId=id,UserCode="FIX"+id,FullName=name,Status=status,PasswordHash="fixture",UserRoles=roles.Select(r=>new UserRole{RoleId=r}).ToList()};
        var students = new[]{U(10,"active","=SUM(1,2)",5),U(11,"locked","Locked Student",5),U(12,"inactive","Inactive Student",5),U(13,"active","Unassigned Student",5,6)};
        students[0].GradeId=70;students[1].GradeId=70;students[2].GradeId=80;
        db.Users.AddRange(students);db.Users.AddRange(U(20,"active","Parent Only",6),U(21,"active","Teacher One",3),U(22,"active","Teacher Two",3),U(23,"active","Assistant",4),U(1,"active","Manager",1),U(2,"active","Admin",2),U(3,"active","Both Management",1,2),U(4,"active","Admin Teacher",2,3));
        foreach(var (status,index) in new[]{"upcoming","active","inactive","completed","legacy_status"}.Select((s,i)=>(s,i))) db.Classes.Add(new Class{ClassId=index+1,ClassName="Fixture "+status,SubjectId=index==0?2:1,GradeId=index==0?80:70,Status=status,StartDate=new(2026,1,1),EndDate=index==4?new(2026,11,30):new(2026,12,31)});
        db.StudentClasses.AddRange(new StudentClass{StudentId=10,ClassId=1,Status="active"},new StudentClass{StudentId=10,ClassId=2,Status="active"},new StudentClass{StudentId=11,ClassId=2,Status="active"},new StudentClass{StudentId=11,ClassId=1,Status="dropped",DroppedAt=new(2026,11,1)},new StudentClass{StudentId=12,ClassId=4,Status="active"});
        db.StudentClasses.AddRange(new StudentClass{StudentId=13,ClassId=3,Status="active"},new StudentClass{StudentId=11,ClassId=3,Status="active",DroppedAt=new(2026,11,1)},new StudentClass{StudentId=10,ClassId=5,Status="active"});
        db.TeacherClasses.AddRange(new TeacherClass{TeacherId=21,ClassId=2},new TeacherClass{TeacherId=22,ClassId=2},new TeacherClass{TeacherId=21,ClassId=1,Status="inactive"});
        db.TaClasses.Add(new TaClass{TaId=23,ClassId=2});
        db.CenterSettings.Add(new CenterSetting{SettingKey="center_name",SettingValue="Fixture Center"});
        foreach(var (id,amount,month,status) in new[]{(1,100m,11,"unpaid"),(2,100m,11,"unpaid"),(3,120m,11,"paid"),(4,100m,11,"unpaid"),(5,100m,11,"pending_adjustment"),(6,100m,12,"unpaid")})
            db.TuitionInvoices.Add(new TuitionInvoice{InvoiceId=id,StudentId=id==4?11:10,ClassId=id==4?1:2,PeriodMonth=(byte)month,PeriodYear=2026,AmountDue=amount,DueDate=new(2026,11,30),Status=status});
        db.Payments.AddRange(
            new Payment{PaymentId=1,InvoiceId=1,Amount=40,PaymentMethod="cash",PaidAt=new(2026,11,30,16,59,59)},
            new Payment{PaymentId=2,InvoiceId=2,Amount=100,PaymentMethod="bank_transfer",PaidAt=new(2026,11,30,17,0,0)},
            new Payment{PaymentId=3,InvoiceId=3,Amount=120,AdditionalChargeAmount=20,PaymentMethod="momo",PaidAt=new(2026,12,1,3,0,0)},
            new Payment{PaymentId=4,InvoiceId=4,Amount=125,PaymentMethod="vnpay",PaidAt=new(2026,12,31,17,0,0)});
        await db.SaveChangesAsync();
    }
    var studentsReport=await Read("students"); Check(studentsReport.Rows.Count==4 && Metric(studentsReport,"Total Students")==4,"Distinct student role accounts, parent excluded, multiple roles counted once");
    Check(Metric(studentsReport,"Active Students")==2 && Metric(studentsReport,"Inactive Students")==1 && Metric(studentsReport,"Locked Students")==1,"All account status counts");
    Check((int)studentsReport.Rows.Single(r=>r.Id==10).Cells[2]! ==2 && (int)studentsReport.Rows.Single(r=>r.Id==11).Cells[2]! ==1,"Distinct effective enrollments, locked retained, dropped excluded");
    Check((int)studentsReport.Rows.Single(r=>r.Id==13).Cells[2]! ==1,"Existing effective-enrollment policy retains suspended non-ended classes, excludes ended links and legacy drop timestamps");
    Check(studentsReport.Charts[0].Points.Single(p=>p.Label=="Unassigned").Value==1,"Unassigned grade chart group");
    Check((await Read("students",new(){GradeId=70})).Rows.Count==2,"Inactive grade relationship remains filterable");
    Check((await Read("students",new(){GradeId=0})).Rows.Single().Id==13,"Unassigned filter uses real nullable relationship");
    var classesReport=await Read("classes");Check(classesReport.Rows.Count==5 && classesReport.Charts[0].Points.Any(p=>p.Label=="legacy_status"),"All class statuses including legacy preserved");
    Check(classesReport.Metrics.Skip(1).All(m=>m.Value==1),"Persisted class status KPI counts");
    var active=classesReport.Rows.Single(r=>r.Id==2);Check((int)active.Cells[3]! ==2 && active.Cells[4]!.ToString()=="Teacher One, Teacher Two" && active.Cells[5]!.ToString()=="Assistant","Multiple staff without student multiplication");
    Check((await Read("classes",new(){SubjectId=2,GradeId=80})).Rows.Single().Id==1,"Subject and grade filters combined");
    var tuition=await Read("tuition",new(){Month=11,Year=2026});
    Check(tuition.Rows.Count==5 && Metric(tuition,"Total Tuition Due")==520 && Metric(tuition,"Collected")==385,"Billing period scope includes payments made outside November, additional charges counted once");
    Check(Metric(tuition,"Outstanding")==160 && Metric(tuition,"Overdue")==60,"Clamped overpayment debt, overdue subset, pending adjustment excluded from overdue");
    Check((await Read("tuition",new(){Month=11,Year=2026,Status="partially_paid"})).Rows.Single().Id==1,"Partial payment filter follows existing balance policy");
    Check(tuition.Rows.Single(r=>r.Id==2).Cells[7]!.ToString()=="paid" && tuition.Rows.Single(r=>r.Id==4).Cells[7]!.ToString()=="paid","Full and historical overpayment canonical paid status");
    Check((await Read("tuition")).Rows.Count==1,"Default Vietnam billing period December 2026");
    var revenue=await Read("revenue",new(){StartDate=new(2026,12,1),EndDate=new(2026,12,31)});
    Check(revenue.Rows.Count==2 && Metric(revenue,"Total Revenue")==220,"Vietnam inclusive start/exclusive end: December first instant included, January first excluded");
    Check(Metric(revenue,"Electronic Payments")==220 && Metric(revenue,"Cash")==0 && Metric(revenue,"Total Transactions")==2,"Actual payment methods, no invoice amount counted as cash flow");
    Check((await Read("revenue",new(){StartDate=new(2026,11,1),EndDate=new(2026,11,30)})).Rows.Single().Id==1,"Vietnam midnight places prior second in November");
    Check((await Read("revenue",new(){PaymentMethod="momo",ClassId=2})).Rows.Single().Id==3,"Payment method and class scope");
    foreach(var (category,data) in new[]{("students",studentsReport),("classes",classesReport),("tuition",tuition),("revenue",revenue)}) {
        var bytes=ReportExportService.CreateWorkbook(data,"Center Manager"); await File.WriteAllBytesAsync(Path.Combine(output,category+".xlsx"),bytes);
        using var workbook=new XLWorkbook(new MemoryStream(bytes));
        Check(workbook.Worksheets.Count==2 && workbook.Worksheets.Contains("Summary") && workbook.Worksheets.Contains("Details"),category+" real XLSX two sheets");
        var details=workbook.Worksheet("Details");Check(details.LastRowUsed()!.RowNumber()==data.Rows.Count+1,category+" workbook exports every matching row, no pagination");
        Check(workbook.Worksheet("Summary").Cell(1,1).GetString()==data.Title && workbook.Worksheet("Summary").Cell(2,1).GetString()=="Fixture Center",category+" title and configured center");
        foreach(var (col,index) in data.Columns.Select((c,i)=>(c,i))) if(col.Type=="currency") Check(details.Cell(2,index+2).DataType==XLDataType.Number,category+" numeric "+col.Label);
        Check(!workbook.Worksheets.SelectMany(w=>w.CellsUsed()).Any(c=>c.HasFormula),category+" free text contains no formulas");
        if(category=="students") Check(details.Cell(2,2).GetString().StartsWith("=SUM(1,2)"),"Formula-like student name preserved literally");
        var kpiRow=6+data.Filters.Count+1;
        foreach(var metric in data.Metrics) Check(workbook.Worksheet("Summary").Cell(kpiRow++,2).GetValue<decimal>()==metric.Value,category+" workbook KPI matches read: "+metric.Label);
        await File.WriteAllTextAsync(Path.Combine(output,category+".json"),JsonSerializer.Serialize(data,new JsonSerializerOptions(JsonSerializerDefaults.Web)));
    }
    var builder=WebApplication.CreateBuilder();builder.Logging.ClearProviders();builder.WebHost.UseUrls("http://127.0.0.1:0");builder.Configuration["Jwt:SecretKey"]="isolated-report-test-key-only";
    builder.Services.AddDbContext<EduTrackDbContext>(o=>o.UseMySql(cs.ConnectionString,new MySqlServerVersion(new Version(8,0,44))));
    builder.Services.AddSingleton<TimeProvider>(clock);builder.Services.AddScoped<ReportReadService>();builder.Services.AddScoped<IReportExportService,ReportExportService>();
    builder.Services.AddAuthentication("Bearer").AddScheme<AuthenticationSchemeOptions,JwtAuthenticationHandler>("Bearer",null);builder.Services.AddAuthorization();builder.Services.AddControllers().AddApplicationPart(typeof(ReportsController).Assembly);
    await using var app=builder.Build();app.UseAuthentication();app.UseAuthorization();app.MapControllers();await app.StartAsync();
    using var http=new HttpClient{BaseAddress=new Uri(app.Services.GetRequiredService<IServer>().Features.Get<IServerAddressesFeature>()!.Addresses.Single())};
    var accounts=new[]{(1,new[]{"center_manager"}),(2,new[]{"admin_staff"}),(21,new[]{"teacher"}),(23,new[]{"teaching_assistant"}),(10,new[]{"student"}),(20,new[]{"parent"}),(3,new[]{"center_manager","admin_staff"}),(4,new[]{"admin_staff","teacher"})};
    foreach(var (id,roles) in accounts.Prepend((0,Array.Empty<string>()))) foreach(var category in new[]{"students","classes","tuition","revenue"}) foreach(var export in new[]{false,true}) {
        using var req=new HttpRequestMessage(HttpMethod.Get,$"/api/reports/{category}{(export?"/export":"")}?role=Center%20Manager&month=11&year=2026");
        if(id!=0) req.Headers.Authorization=new AuthenticationHeaderValue("Bearer",JwtAuthHelper.GenerateToken(new AuthUserDto{UserId=id,UserCode="FIX",FullName="Fixture",Roles=roles.ToList(),PrimaryRole=roles[0],Status="active"},builder.Configuration["Jwt:SecretKey"]!));
        using var response=await http.SendAsync(req);var allowed=roles.Contains("center_manager")||(roles.Contains("admin_staff")&&(category=="students"||category=="tuition"));
        Check(response.StatusCode==(id==0?HttpStatusCode.Unauthorized:allowed?HttpStatusCode.OK:HttpStatusCode.Forbidden),$"HTTP {id}/{string.Join('+',roles)} {category} export={export}: {response.StatusCode}");
        if(allowed&&export){using var wb=new XLWorkbook(new MemoryStream(await response.Content.ReadAsByteArrayAsync()));Check(wb.Worksheet("Summary").Cell(4,2).GetString()==(roles.Contains("center_manager")?"Center Manager":"Admin Staff"),"Workbook attribution ignores role query");}
    }
    foreach(var (category,query) in new[]{("students","gradeId=70"),("classes","subjectId=2&gradeId=80"),("tuition","month=11&year=2026&status=partially_paid"),("revenue","startDate=2026-12-01&endDate=2026-12-31&paymentMethod=momo")}) {
        http.DefaultRequestHeaders.Authorization=new AuthenticationHeaderValue("Bearer",JwtAuthHelper.GenerateToken(new AuthUserDto{UserId=1,UserCode="FIX",FullName="Fixture",Roles=["center_manager"],PrimaryRole="center_manager",Status="active"},builder.Configuration["Jwt:SecretKey"]!));
        var scoped=await http.GetFromJsonAsync<ReportData>($"/api/reports/{category}?{query}&page=1&pageSize=1");
        var exported=await http.GetByteArrayAsync($"/api/reports/{category}/export?{query}&page=1&pageSize=1");
        using var wb=new XLWorkbook(new MemoryStream(exported));
        Check(wb.Worksheet("Details").LastRowUsed()!.RowNumber()==scoped!.Rows.Count+1,category+" HTTP filtered workbook scope equals JSON, pagination parameters ignored");
        var kpiRow=6+scoped.Filters.Count+1;
        foreach(var metric in scoped.Metrics) Check(wb.Worksheet("Summary").Cell(kpiRow++,2).GetValue<decimal>()==metric.Value,category+" HTTP filtered workbook totals equal JSON");
        Check(wb.Worksheet("Summary").Cell(3,2).DataType==XLDataType.DateTime,category+" generated timestamp stored as real Excel date");
    }
    // Unknown/missing financial references must survive. Only this disposable fixture disables FK checks.
    await using(var db=Db()) {
        await db.Database.OpenConnectionAsync();await db.Database.ExecuteSqlRawAsync("SET FOREIGN_KEY_CHECKS=0");
        await db.Database.ExecuteSqlRawAsync("INSERT INTO payment (payment_id,invoice_id,amount,additional_charge_amount,payment_method,paid_at) VALUES (99,999,15,0,'legacy_method','2026-12-03 00:00:00')");
        await db.Database.ExecuteSqlRawAsync("INSERT INTO classes (class_id,class_name,subject_id,grade_id,tuition_fee,start_date,status) VALUES (99,'Missing references',999,NULL,0,'2026-01-01','legacy_status')");
        await db.Database.ExecuteSqlRawAsync("INSERT INTO tuition_invoices (invoice_id,student_id,class_id,period_month,period_year,amount_due,due_date,status) VALUES (98,999,999,1,2025,100,'2025-01-31','unpaid')");
        await db.Database.ExecuteSqlRawAsync("SET FOREIGN_KEY_CHECKS=1");
    }
    var orphan=await Read("revenue");Check(orphan.Rows.Single(r=>r.Id==99).Cells[1]!.ToString()=="Unknown student" && Metric(orphan,"Total Revenue")==275,"Orphaned legacy payment retained once without fabricated identity");
    Check(orphan.Charts[1].Points.Any(p=>p.Label=="legacy_method"&&p.Value==15),"Unknown historical payment method remains separately visible");
    Check((await Read("classes")).Rows.Single(r=>r.Id==99).Cells[1]!.ToString()=="Unknown subject","Missing subject does not discard a legacy class");
    var missingInvoice=(await Read("tuition",new(){Month=1,Year=2025})).Rows.Single();
    Check(missingInvoice.Cells[0]!.ToString()=="Unknown student"&&missingInvoice.Cells[1]!.ToString()=="Unknown class","Missing invoice relationships preserve debt without fabricated identities");
    // Additional fixtures live only on the identity-checked disposable server.
    await using(var db=Db()) {
        db.Classes.Add(new Class{ClassId=100,ClassName="Historical debt fixture",SubjectId=1,GradeId=70,Status="completed",StartDate=new(2024,1,1),EndDate=new(2026,12,31)});
        db.Classes.AddRange(Enumerable.Range(200,11).Select(id=>new Class{ClassId=id,ClassName="Chart fixture "+id,SubjectId=1,GradeId=70,Status="active",StartDate=new(2026,1,1)}));
        foreach(var (id,month,year,amount,student) in new[]{(1001,9,2024,1500000m,12),(1002,10,2025,1000000m,11),(1003,11,2025,1500000m,12),(1004,12,2026,1800000m,11),(1005,1,2024,100m,12),(1006,2,2024,100m,11)})
            db.TuitionInvoices.Add(new TuitionInvoice{InvoiceId=id,StudentId=student,ClassId=100,PeriodMonth=(byte)month,PeriodYear=(short)year,AmountDue=amount,DueDate=new(year,month,DateTime.DaysInMonth(year,month)),Status=id>=1005?"paid":"unpaid"});
        db.Payments.AddRange(new Payment{PaymentId=1005,InvoiceId=1005,Amount=100,PaymentMethod="cash",PaidAt=new(2024,1,1)},new Payment{PaymentId=1006,InvoiceId=1006,Amount=10000100,PaymentMethod="cash",PaidAt=new(2024,1,1)});
        await db.SaveChangesAsync();
    }
    await using(var db=Db()) {
        var debt=await new ReportReadService(db,clock).ReadOverdue(100);
        Check(debt.TotalOverdue==4000000,"All-period 4,000,000 overdue debt includes previous years, inactive/locked students and completed class");
        Check(!db.ChangeTracker.Entries().Any(),"Overdue aggregate tracks no business entities");
        Check(debt.Scope=="Overdue invoices across all billing periods and years"&&debt.ClassId==100,"Aggregate metadata identifies all-period class scope");
        Check((await new ReportReadService(db,clock).ReadOverdue(null)).TotalOverdue==4000260,"Paid and overpaid invoices never offset unrelated debts; missing historical references retained");
        Check((await new ReportReadService(db,clock).ReadOverdue(1)).TotalOverdue==0,"Historical overpayment clamps separately to zero");
        Check((await new ReportReadService(db,clock).ReadOverdue(2)).TotalOverdue==160,"Partial payment leaves only 60 overdue plus December overdue 100; pending adjustment 100 excluded");
    }
    Check(Metric(await Read("tuition",new(){Month=12,Year=2026,ClassId=100}),"Outstanding")==1800000,"Example December Outstanding is 1,800,000 independently of all-period Total Overdue 4,000,000");
    Check((await Read("tuition")).Rows.Count==2,"Existing tuition endpoint still defaults to current billing month, not all periods");
    http.DefaultRequestHeaders.Authorization=null;
    foreach(var (id,roles) in accounts.Prepend((0,Array.Empty<string>()))) {
        using var req=new HttpRequestMessage(HttpMethod.Get,"/api/reports/tuition/overdue?classId=100&role=Center%20Manager&month=11&year=2020&status=paid&searchTerm=none&paymentMethod=momo");
        if(id!=0)req.Headers.Authorization=new AuthenticationHeaderValue("Bearer",JwtAuthHelper.GenerateToken(new AuthUserDto{UserId=id,UserCode="FIX",FullName="Fixture",Roles=roles.ToList(),PrimaryRole=roles[0],Status="active"},builder.Configuration["Jwt:SecretKey"]!));
        using var response=await http.SendAsync(req);var allowed=roles.Contains("center_manager")||roles.Contains("admin_staff");
        Check(response.StatusCode==(id==0?HttpStatusCode.Unauthorized:allowed?HttpStatusCode.OK:HttpStatusCode.Forbidden),"Overdue HTTP authorization "+id+" "+string.Join('+',roles));
        if(allowed)Check((await response.Content.ReadFromJsonAsync<TuitionOverdueSummary>())!.TotalOverdue==4000000,"Overdue ignores period/detail/spoofed role parameters for authorized identity "+id);
    }
    http.DefaultRequestHeaders.Authorization=new AuthenticationHeaderValue("Bearer",JwtAuthHelper.GenerateToken(new AuthUserDto{UserId=1,UserCode="FIX",FullName="Fixture",Roles=["center_manager"],PrimaryRole="center_manager",Status="active"},builder.Configuration["Jwt:SecretKey"]!));
    Check((await http.GetFromJsonAsync<TuitionOverdueSummary>("/api/reports/tuition/overdue?month=12&year=2026"))!.TotalOverdue==(await http.GetFromJsonAsync<TuitionOverdueSummary>("/api/reports/tuition/overdue?month=1&year=2024"))!.TotalOverdue,"Month/year changes cannot change all-period total");
    Check((await http.GetAsync("/api/reports/tuition/overdue?classId=0")).StatusCode==HttpStatusCode.BadRequest,"Invalid aggregate class ID returns 400");
    // Boundary/policy fixtures are rolled back before browser acceptance, isolated server only.
    await using(var db=Db()) {
        await using var transaction=await db.Database.BeginTransactionAsync();
        db.TuitionInvoices.AddRange(
            new TuitionInvoice{InvoiceId=2001,StudentId=11,ClassId=100,PeriodMonth=12,PeriodYear=2026,AmountDue=10,DueDate=new(2026,12,2),Status="unpaid"},
            new TuitionInvoice{InvoiceId=2002,StudentId=12,ClassId=100,PeriodMonth=12,PeriodYear=2026,AmountDue=20,DueDate=new(2026,12,3),Status="unpaid"},
            new TuitionInvoice{InvoiceId=2003,StudentId=11,ClassId=100,PeriodMonth=12,PeriodYear=2026,AmountDue=100,DueDate=new(2026,12,1),Status="unpaid"},
            new TuitionInvoice{InvoiceId=2004,StudentId=12,ClassId=100,PeriodMonth=12,PeriodYear=2026,AmountDue=90,DueDate=new(2026,12,1),Status="pending_adjustment"},
            new TuitionInvoice{InvoiceId=2005,StudentId=11,ClassId=100,PeriodMonth=12,PeriodYear=2026,AmountDue=10,DueDate=new(2026,12,1),Status="paid"});
        db.Payments.AddRange(new Payment{PaymentId=2003,InvoiceId=2003,Amount=30,PaymentMethod="cash",PaidAt=new(2026,12,1)},new Payment{PaymentId=2005,InvoiceId=2005,Amount=20,PaymentMethod="cash",PaidAt=new(2026,12,1)});
        await db.SaveChangesAsync();db.ChangeTracker.Clear();
        var service=new ReportReadService(db,clock);
        Check((await service.ReadOverdue(100)).TotalOverdue==4000070,"Due today/future and pending adjustment excluded; partial overdue contributes only 70; overpaid contributes zero");
        var beforeMidnight=new ReportReadService(db,new FixedClock(new DateTimeOffset(2026,12,1,16,59,59,TimeSpan.Zero)));
        var afterMidnight=new ReportReadService(db,new FixedClock(new DateTimeOffset(2026,12,1,17,0,0,TimeSpan.Zero)));
        Check((await beforeMidnight.ReadOverdue(100)).TotalOverdue==4000000,"Due date remains payable until Vietnam midnight, not UTC midnight");
        Check((await afterMidnight.ReadOverdue(100)).TotalOverdue==4000070,"Overdue begins at exclusive due-day end in Vietnam");
        var nextDay=new ReportReadService(db,new FixedClock(new DateTimeOffset(2026,12,2,17,0,0,TimeSpan.Zero)));
        Check((await nextDay.ReadOverdue(100)).TotalOverdue==4000080,"Next Vietnam date includes yesterday debt but not today's due invoice");
        var month=await service.Read("tuition",new(){Month=12,Year=2026,ClassId=100});
        Check(Metric(month,"Overdue")==70,"Aggregate and existing monthly overdue policy agree for identical eligible invoices");
        Check((await http.GetAsync("/api/reports/tuition/outstanding")).StatusCode==HttpStatusCode.NotFound,"Obsolete all-period outstanding endpoint removed");
        await transaction.RollbackAsync();
    }
    // All persisted payment rows are confirmed receipts; the schema has no pending/failed state to synthesize.
    Console.WriteLine($"{count} report assertions passed; development database never used by this suite.");
    if (args.Contains("--serve")) {
        await using(var browserFixture=Db()) {
            browserFixture.Users.AddRange(Enumerable.Range(100,12).Select(id=>new User{UserId=id,UserCode="BROWSER"+id,FullName="Pagination Student "+id,PasswordHash="fixture",Status="active",GradeId=80,UserRoles=[new UserRole{RoleId=5}]}));
            await browserFixture.SaveChangesAsync();
        }
        var tokens=accounts.ToDictionary(a=>string.Join('+',a.Item2),a=>JwtAuthHelper.GenerateToken(new AuthUserDto{UserId=a.Item1,UserCode="FIX",FullName="Fixture",Roles=a.Item2.ToList(),PrimaryRole=a.Item2[0],Status="active"},builder.Configuration["Jwt:SecretKey"]!));
        await File.WriteAllTextAsync(Path.Combine(output,"host.json"),JsonSerializer.Serialize(new{url=http.BaseAddress!.ToString(),tokens}));
        Console.WriteLine("Isolated report host ready for Chromium acceptance.");
        while(!File.Exists(Path.Combine(output,"stop-host"))) await Task.Delay(300);
    }
    await app.StopAsync();
} finally { await using var cleanup=Db(); await cleanup.Database.EnsureDeletedAsync(); }

sealed class FixedClock(DateTimeOffset? instant=null) : TimeProvider { public override DateTimeOffset GetUtcNow()=>instant ?? new DateTimeOffset(2026,12,2,3,0,0,TimeSpan.Zero); }
