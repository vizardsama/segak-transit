/**
 * Fail: Code.gs
 * Fungsi Utama Backend untuk Sistem e-SegakTransit SK Fajar Harapan K9
 */

function doGet(e) {
  return HtmlService.createHtmlOutputFromFile('index')
      .setTitle('e-SegakTransit SK Fajar Harapan K9')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL); 
}

function getSessionsAndInitialData(sessionName) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    
    // 1. Dapatkan semua sesi ujian (AMBIL SEMUA KECUALI 'datamurid')
    var allSheets = ss.getSheets();
    var sessions = [];
    for (var i = 0; i < allSheets.length; i++) {
      var sName = allSheets[i].getName();
      if (sName !== "datamurid") {
        sessions.push(sName);
      }
    }
    
    if (sessions.length === 0) {
      sessions.push("Rekod Ujian");
    }

    var targetSession = sessionName || sessions[0];

    // 2. Dapatkan Senarai Murid
    var sheetMurid = ss.getSheetByName('datamurid');
    if (!sheetMurid) return { success: false, message: "Helaian bernama 'datamurid' tidak dijumpai." };

    var data = sheetMurid.getDataRange().getValues();
    var studentsByClass = {};
    var currentYear = new Date().getFullYear();
    
    for (var r = 1; r < data.length; r++) {
      var nama = data[r][0] ? data[r][0].toString().trim() : "";
      var tarikhLahir = data[r][1];
      var tahunTingkatan = data[r][2] ? data[r][2].toString().trim() : "";
      var namaKelas = data[r][3] ? data[r][3].toString().trim() : "";
      var kelas = (tahunTingkatan + " " + namaKelas).trim().toUpperCase();
      var jantinaStr = data[r][4] ? data[r][4].toString().trim().toLowerCase() : "";
      
      if (nama && kelas) {
        var jantina = "Lelaki"; 
        if (jantinaStr === "perempuan" || jantinaStr === "p") jantina = "Perempuan";

        var umur = 10; 
        if (tarikhLahir) {
          if (tarikhLahir instanceof Date) {
            umur = currentYear - tarikhLahir.getFullYear();
          } else {
            var parts = tarikhLahir.toString().split(/[-/]/);
            if (parts.length === 3) {
              var yearStr = parts[0].length === 4 ? parts[0] : (parts[2].length === 4 ? parts[2] : "");
              if (yearStr) umur = currentYear - parseInt(yearStr);
            } else {
              var d = new Date(tarikhLahir);
              if (!isNaN(d.getTime())) umur = currentYear - d.getFullYear();
            }
          }
        }
        
        // SEGAK hanya untuk murid 10 hingga 17 tahun
        if (umur < 10 || umur > 17) continue;

        if (!studentsByClass[kelas]) studentsByClass[kelas] = [];
        studentsByClass[kelas].push({ nama: nama, umur: umur.toString(), jantina: jantina });
      }
    }
    
    // Logik Susunan Kelas Khas (Tahun / Tingkatan)
    var classes = Object.keys(studentsByClass).sort(function(a, b) {
      function getWeight(name) {
        var n = name.toUpperCase(); var w = 0;
        if (n.indexOf("PRASEKOLAH") > -1 || n.indexOf("PRA") > -1) w -= 10; // Pra paling atas
        if (n.indexOf("TINGKATAN") > -1 || n.indexOf("TING ") > -1) w += 100; 
        
        if (n.indexOf("SATU") > -1 || n.indexOf(" 1") > -1) w += 1;
        else if (n.indexOf("DUA") > -1 || n.indexOf(" 2") > -1) w += 2;
        else if (n.indexOf("TIGA") > -1 || n.indexOf(" 3") > -1) w += 3;
        else if (n.indexOf("EMPAT") > -1 || n.indexOf(" 4") > -1) w += 4;
        else if (n.indexOf("LIMA") > -1 || n.indexOf(" 5") > -1) w += 5;
        else if (n.indexOf("ENAM") > -1 || n.indexOf(" 6") > -1) w += 6;
        return w;
      }
      var weightA = getWeight(a); var weightB = getWeight(b);
      if (weightA !== weightB) return weightA - weightB;
      return a.localeCompare(b); 
    });

    for (var k in studentsByClass) {
      studentsByClass[k].sort(function(a, b) { return a.nama.localeCompare(b.nama); });
    }

    // 3. Dapatkan Peta Status Rekod untuk Sesi Ujian Terpilih
    function hasRecordValue(val) {
      return val !== "" && val !== null && val !== undefined;
    }

    var existingRecords = {};
    var sheetRekod = ss.getSheetByName(targetSession);
    if (sheetRekod) {
      var dataRekod = sheetRekod.getDataRange().getValues();
      for(var i = 1; i < dataRekod.length; i++) {
        var kRekod = dataRekod[i][1];
        var nRekod = dataRekod[i][2];
        if(!existingRecords[kRekod]) existingRecords[kRekod] = {};
        
        existingRecords[kRekod][nRekod] = {
          bmi: hasRecordValue(dataRekod[i][7]),
          nadi: hasRecordValue(dataRekod[i][9]),
          tubi: hasRecordValue(dataRekod[i][10]),
          ringkuk: hasRecordValue(dataRekod[i][11]),
          jangkauan: hasRecordValue(dataRekod[i][12]),
          isFullyTested: true 
        };
      }
    }
    
    return { success: true, classes: classes, studentsByClass: studentsByClass, existingRecords: existingRecords, sessions: sessions, currentSession: targetSession };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

function checkAndCreateFolder() {
  var folderName = "Arkib Laporan e-SegakTransit"; 
  var folders = DriveApp.searchFolders("title = '" + folderName + "' and trashed = false");
  if (folders.hasNext()) return folders.next().getId();
  return DriveApp.createFolder(folderName).getId();
}

// Gunakan parameter sesi ujian
function getSheetForSession(ss, sessionName) {
  var sName = sessionName || 'Rekod Ujian';
  var sheet = ss.getSheetByName(sName);
  if (!sheet) {
    sheet = ss.insertSheet(sName);
    var headers = ['Timestamp', 'Kelas', 'Nama Murid', 'Jantina', 'Umur', 'Tinggi (cm)', 'Berat (kg)', 'BMI', 'Status BMI', 'Naik Turun Bangku', 'Tekan Tubi', 'Ringkuk Tubi Separa', 'Jangkauan Melunjur'];
    sheet.appendRow(headers);
    sheet.getRange("A1:M1").setFontWeight("bold");
  }
  return sheet;
}

function saveData(formData, sessionName) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = getSheetForSession(ss, sessionName);

    var data = sheet.getDataRange().getValues();
    var mapRowIndex = {};
    for (var i = 1; i < data.length; i++) {
      var k = data[i][1]; var n = data[i][2];
      mapRowIndex[k + "_" + n] = i + 1;
    }

    var rowNum = mapRowIndex[formData.kelas + "_" + formData.nama];

    if (rowNum) {
      sheet.getRange(rowNum, 4).setValue(formData.jantina);
      sheet.getRange(rowNum, 5).setValue(formData.umur);
      sheet.getRange(rowNum, 6).setValue(formData.tinggi);
      sheet.getRange(rowNum, 7).setValue(formData.berat);
      sheet.getRange(rowNum, 8).setValue(formData.bmi);
      sheet.getRange(rowNum, 9).setValue(formData.statusBmi);
      sheet.getRange(rowNum, 10).setValue(formData.naikTurunBangku);
      sheet.getRange(rowNum, 11).setValue(formData.tekanTubi);
      sheet.getRange(rowNum, 12).setValue(formData.ringkukTubi);
      sheet.getRange(rowNum, 13).setValue(formData.jangkauan);
      sheet.getRange(rowNum, 1).setValue(new Date()); 
    } else {
      var rowData = [
        new Date(), formData.kelas, formData.nama, formData.jantina, formData.umur,
        formData.tinggi, formData.berat, formData.bmi, formData.statusBmi,
        formData.naikTurunBangku, formData.tekanTubi, formData.ringkukTubi, formData.jangkauan
      ];
      sheet.appendRow(rowData);
    }
    
    checkAndCreateFolder();
    return { success: true, message: 'Data Ujian berjaya direkodkan!' };
  } catch (error) {
    return { success: false, message: 'Gagal menyimpan: ' + error.toString() };
  }
}

function simpanDataBerkelompok(payload, sessionName) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = getSheetForSession(ss, sessionName);

    var data = sheet.getDataRange().getValues();
    var stesen = payload.stesen;
    var kelas = payload.kelas;
    var rekodList = payload.rekod;

    var mapRowIndex = {};
    for (var i = 1; i < data.length; i++) {
      var k = data[i][1]; var n = data[i][2];
      mapRowIndex[k + "_" + n] = i + 1;
    }

    rekodList.forEach(function(murid) {
       var rowNum = mapRowIndex[kelas + "_" + murid.nama];
       
       if (rowNum) {
          if (stesen === 'bmi') {
             sheet.getRange(rowNum, 6).setValue(murid.tinggi); sheet.getRange(rowNum, 7).setValue(murid.berat);
             sheet.getRange(rowNum, 8).setValue(murid.bmi); sheet.getRange(rowNum, 9).setValue(murid.statusBmi);
          } else if (stesen === 'nadi') { sheet.getRange(rowNum, 10).setValue(murid.nadi); }
          else if (stesen === 'tubi') { sheet.getRange(rowNum, 11).setValue(murid.tubi); }
          else if (stesen === 'ringkuk') { sheet.getRange(rowNum, 12).setValue(murid.ringkuk); }
          else if (stesen === 'jangkauan') { sheet.getRange(rowNum, 13).setValue(murid.jangkauan); }
          sheet.getRange(rowNum, 1).setValue(new Date()); 
          
       } else {
          var newRow = [new Date(), kelas, murid.nama, murid.jantina, murid.umur, "", "", "", "", "", "", "", ""];
          if (stesen === 'bmi') {
             newRow[5] = murid.tinggi; newRow[6] = murid.berat; newRow[7] = murid.bmi; newRow[8] = murid.statusBmi;
          } else if (stesen === 'nadi') { newRow[9] = murid.nadi; }
          else if (stesen === 'tubi') { newRow[10] = murid.tubi; }
          else if (stesen === 'ringkuk') { newRow[11] = murid.ringkuk; }
          else if (stesen === 'jangkauan') { newRow[12] = murid.jangkauan; }
          
          sheet.appendRow(newRow);
       }
    });

    return { success: true, message: 'Rekod berjaya disimpan!' };
  } catch(e) {
    return { success: false, message: e.toString() };
  }
}

function getRekodByKelas(kelasStr, sessionName) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = getSheetForSession(ss, sessionName);
    var data = sheet.getDataRange().getDisplayValues();
    var result = [];

    for (var i = 1; i < data.length; i++) {
      if (data[i][1] === kelasStr) {
        result.push([
          data[i][2],  // Nama 0
          data[i][3],  // Jantina 1
          data[i][7],  // BMI 2
          data[i][8],  // Status 3
          data[i][9],  // Nadi 4
          data[i][10], // Tubi 5
          data[i][11], // Ringkuk 6
          data[i][12], // Jangkauan 7
          data[i][4],  // Umur 8
          data[i][5],  // Tinggi 9
          data[i][6]   // Berat 10
        ]);
      }
    }
    return { success: true, data: result };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

// Fungsi asal untuk dapatkan satu sesi
function getAllRekod(sessionName) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = getSheetForSession(ss, sessionName);
    var data = sheet.getDataRange().getDisplayValues();
    if(data.length > 0) data.shift();
    return { success: true, data: data };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

// FUNGSI BAHARU: Dapatkan data untuk DUA sesi untuk perbandingan
function getComparisonData(session1, session2) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    
    var s1 = ss.getSheetByName(session1);
    var d1 = s1 ? s1.getDataRange().getDisplayValues() : [];
    if(d1.length > 0) d1.shift();

    var s2 = ss.getSheetByName(session2);
    var d2 = s2 ? s2.getDataRange().getDisplayValues() : [];
    if(d2.length > 0) d2.shift();

    return { success: true, data1: d1, data2: d2 };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

function deleteRecord(payload, sessionName) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = getSheetForSession(ss, sessionName);
    var data = sheet.getDataRange().getValues();
    var kelas = payload.kelas;
    var nama = payload.nama;

    for (var i = data.length - 1; i >= 1; i--) { 
      if (data[i][1] === kelas && data[i][2] === nama) {
        sheet.deleteRow(i + 1); 
        return { success: true, message: 'Rekod berjaya dipadam sepenuhnya.' };
      }
    }
    return { success: false, message: 'Rekod tidak dijumpai di dalam pangkalan data.' };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}