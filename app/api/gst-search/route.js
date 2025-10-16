import { NextResponse } from 'next/server';
import fs from 'fs/promises'; 
import path from 'path';     

// --- Utility Functions ---

// Safely extracts a trimmed string value from a column (handles missing keys)
const getTrimmedString = (row, columnKey) => {
    const value = row[columnKey];
    return value !== undefined && value !== null ? String(value).trim() : '';
};

// Function to parse the data structure from your JSON
const parseGstData = (data) => {
    let allItems = [];
    
    // Define the tables and their fixed CGST/SGST rates based on the JSON keys
    const tables = [
        { key: "Table 1", cgst: 2.5, sgst: 2.5, schedule: "Schedule I" },
        { key: "Table 2", cgst: 9, sgst: 9, schedule: "Schedule II" },
        // Add other tables (Table 3, Table 4, etc.) as needed, adjusting Column keys if necessary
        // Example for Table 3 (20%):
        // { key: "Table 3", cgst: 20, sgst: 20, schedule: "Schedule III" },
    ];
    
    for (const table of tables) {
        const jsonDataTable = data[table.key];
        
        if (Array.isArray(jsonDataTable)) {
            jsonDataTable.forEach((row) => {
                // ⚠️ CRITICAL FIX: Mapping HSN from 'Column2' and Description from 'Column3'
                const hsnCode = getTrimmedString(row, 'Column2');
                const description = getTrimmedString(row, 'Column3');

                // Skip rows that don't look like actual data entries
                if (!hsnCode || hsnCode.length < 2 || hsnCode.startsWith('[')) {
                    return; 
                }

                allItems.push({
                    hsn: hsnCode,
                    description: description,
                    sgst: table.sgst,
                    cgst: table.cgst,
                    igst: table.cgst + table.sgst, // IGST is the sum
                    schedule: table.schedule
                });
            });
        }
    }

    return allItems;
};
// --- End of Utility Functions ---

let cachedSearchableItems = null;

async function getSearchableItems() {
    if (cachedSearchableItems) {
        return cachedSearchableItems; 
    }
    
    // Construct the absolute path to public/gstdata.json (as determined previously)
    const dataFilePath = path.join(process.cwd(), 'public', 'gstdata.json');
    
    try {
        const fileContents = await fs.readFile(dataFilePath, 'utf-8');
        const rawGstData = JSON.parse(fileContents);
        cachedSearchableItems = parseGstData(rawGstData);
        return cachedSearchableItems;
    } catch (error) {
        console.error("🔴 Failed to read GST data from public folder:", error.message);
        // Ensure this log appears in your terminal if the file read fails
        return [];
    }
}


export async function POST(request) {
    try {
        const reqBody = await request.json();
        const query = reqBody.query;

        if (!query || query.length < 2) {
            return NextResponse.json({ results: [] });
        }
        
        const searchableItems = await getSearchableItems(); 
        
        // ⚠️ TEMPORARY LOG: Check if data was loaded. REMOVE THIS AFTER TESTING.
        console.log('Total items loaded:', searchableItems.length); 

        // --- Search Logic ---
        const searchTerm = query.trim().toLowerCase();
        const isHsnSearch = /^\d+$/.test(searchTerm);

        const results = searchableItems.filter(item => {
            // 🟢 HSN comparison: MUST convert to string before comparison
            const itemHsn = String(item.hsn).trim().toLowerCase();

            if (isHsnSearch) {
                // Check if HSN code matches (8443 matches '8443', '844300', etc. for partial HSN)
                return itemHsn.includes(searchTerm);
            } else {
                // Description search
                const itemDescription = item.description ? item.description.toLowerCase() : '';
                return itemDescription.includes(searchTerm);
            }
        });
        // --- End of Search Logic ---

        return NextResponse.json({ results: results.slice(0, 5) });

    } catch (error) {
        console.error('API Error:', error);
        return NextResponse.json({ 
            error: 'Internal server error while searching for GST rates.',
            details: error.message
        }, { status: 500 });
    }
}