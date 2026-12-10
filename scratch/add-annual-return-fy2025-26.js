const fs = require('fs');
const path = require('path');
const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
const mongoose = require(path.join(__dirname, '../backend/node_modules/mongoose'));

const MONGO_URI = process.env.MONGO_URI || process.env.MONGODB_URI || "mongodb+srv://connplexb2b_db_user:Jahnvi04@cluster0.bdbdo1c.mongodb.net/connplex_b2b?retryWrites=true&w=majority";
const ANNUAL_RETURNS_ID = "6805e8297f482b5677025887";

const SRC_PATH = "C:\\Users\\admin\\Downloads\\ANNUAL RETURN FY 2025-26.pdf";
const FILE_ID = "a1012202-6000-4000-8000-000000000001";
const FILE_NAME = "ANNUAL RETURN FY 2025-26.pdf";
const STORED_NAME = `${FILE_ID}.pdf`;
const RELATIVE_URL = `/uploads/investors/${ANNUAL_RETURNS_ID}/${STORED_NAME}`;
const MIME_TYPE = "application/pdf";
const TITLE = "ANNUAL RETURN FY 2025-26";

async function run() {
  try {
    // 1. Verify source PDF
    if (!fs.existsSync(SRC_PATH)) {
      throw new Error(`Source PDF file does not exist at: ${SRC_PATH}`);
    }
    const pdfBuffer = fs.readFileSync(SRC_PATH);
    const size = pdfBuffer.length;
    console.log(`Source PDF loaded from ${SRC_PATH}: ${size} bytes`);

    // 2. Copy to public/uploads/investors/{ANNUAL_RETURNS_ID}/
    const uploadDir = path.join(__dirname, "../public/uploads/investors", ANNUAL_RETURNS_ID);
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    fs.writeFileSync(path.join(uploadDir, STORED_NAME), pdfBuffer);
    fs.writeFileSync(path.join(uploadDir, FILE_NAME), pdfBuffer);
    console.log(`Saved files to ${uploadDir}`);

    // Copy to direct public/uploads/ directory for fallback lookup
    const directUploadsDir = path.join(__dirname, "../public/uploads");
    if (!fs.existsSync(directUploadsDir)) {
      fs.mkdirSync(directUploadsDir, { recursive: true });
    }
    fs.writeFileSync(path.join(directUploadsDir, STORED_NAME), pdfBuffer);
    fs.writeFileSync(path.join(directUploadsDir, FILE_NAME), pdfBuffer);
    console.log(`Saved files to ${directUploadsDir}`);

    // 3. Connect to MongoDB
    console.log("Connecting to MongoDB...");
    await mongoose.connect(MONGO_URI);
    console.log("Connected successfully to MongoDB.");

    const db = mongoose.connection.db;

    // 4. Save binary file content to MongoDB (investorfilecontents collection)
    const fileContentCol = db.collection('investorfilecontents');
    const filenamesToStore = [
      STORED_NAME,
      FILE_NAME,
      TITLE
    ];

    for (const fname of filenamesToStore) {
      const existingFileContent = await fileContentCol.findOne({ filename: fname });
      if (existingFileContent) {
        console.log(`Updating file content for ${fname} in MongoDB.`);
        await fileContentCol.updateOne(
          { filename: fname },
          { $set: { data: pdfBuffer, mimeType: MIME_TYPE, updatedAt: new Date() } }
        );
      } else {
        console.log(`Inserting new file content for ${fname} into MongoDB.`);
        await fileContentCol.insertOne({
          filename: fname,
          data: pdfBuffer,
          mimeType: MIME_TYPE,
          createdAt: new Date(),
          updatedAt: new Date()
        });
      }
    }

    // 5. Update the investor document in MongoDB (investors collection)
    const investorCol = db.collection('investors');
    const investorDoc = await investorCol.findOne({ id: ANNUAL_RETURNS_ID });

    const newFileEntry = {
      id: FILE_ID,
      originalName: FILE_NAME,
      storedName: STORED_NAME,
      url: RELATIVE_URL,
      mimeType: MIME_TYPE,
      size: size,
      title: TITLE
    };

    if (!investorDoc) {
      console.log(`Investor document with ID ${ANNUAL_RETURNS_ID} (Annual Returns) not found in DB. Inserting new.`);
      await investorCol.insertOne({
        id: ANNUAL_RETURNS_ID,
        title: "Annual Returns",
        type: "Files",
        parent: "",
        files: [newFileEntry],
        createdAt: new Date(),
        updatedAt: new Date()
      });
    } else {
      console.log(`Investor document with ID ${ANNUAL_RETURNS_ID} found. Existing files: ${(investorDoc.files || []).length}.`);
      let updatedFiles = (investorDoc.files || []).filter(
        f => f.id !== FILE_ID &&
             f.storedName !== STORED_NAME &&
             (f.title || '').toUpperCase().trim() !== TITLE &&
             (f.originalName || '').toLowerCase().trim() !== FILE_NAME.toLowerCase()
      );
      updatedFiles.unshift(newFileEntry);

      await investorCol.updateOne(
        { id: ANNUAL_RETURNS_ID },
        {
          $set: {
            files: updatedFiles,
            updatedAt: new Date()
          }
        }
      );
      console.log(`MongoDB investor document updated. Total files in Annual Returns: ${updatedFiles.length}`);
    }

    // 6. Update local data/admin-investors.json
    const jsonPath = path.join(__dirname, '../data/admin-investors.json');
    if (fs.existsSync(jsonPath)) {
      const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      let arItem = data.find(
        e => e.id === ANNUAL_RETURNS_ID ||
             (e.title || '').toLowerCase().trim() === 'annual returns' ||
             (e.title || '').toLowerCase().trim() === 'annual return'
      );
      if (arItem) {
        let files = (arItem.files || []).filter(
          f => f.id !== FILE_ID &&
               f.storedName !== STORED_NAME &&
               (f.title || '').toUpperCase().trim() !== TITLE &&
               (f.originalName || '').toLowerCase().trim() !== FILE_NAME.toLowerCase()
        );
        files.unshift(newFileEntry);
        arItem.files = files;
        arItem.updatedAt = new Date().toISOString();
      } else {
        arItem = {
          id: ANNUAL_RETURNS_ID,
          title: "Annual Returns",
          type: "Files",
          parent: "",
          files: [newFileEntry],
          updatedAt: new Date().toISOString()
        };
        data.push(arItem);
      }
      fs.writeFileSync(jsonPath, JSON.stringify(data, null, 2), 'utf8');
      console.log("Updated data/admin-investors.json successfully.");
    }

    console.log("All updates completed successfully!");
  } catch (err) {
    console.error("Error during execution:", err);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
    console.log("Disconnected from MongoDB.");
  }
}

run();
