// Global table sorting function
function sortTable(columnIndex) {
    const table = document.getElementById('opt-results-table');
    const tbody = table.querySelector('tbody');
    const rows = Array.from(tbody.querySelectorAll('tr'));
    
    // Get current sort direction
    const th = table.querySelectorAll('th')[columnIndex];
    const currentSort = th.dataset.sort || 'asc';
    const newSort = currentSort === 'asc' ? 'desc' : 'asc';
    
    // Clear all sort indicators
    table.querySelectorAll('th').forEach(header => {
        delete header.dataset.sort;
        header.style.color = '';
    });
    
    // Set new sort indicator
    th.dataset.sort = newSort;
    th.style.color = newSort === 'desc' ? '#d32f2f' : '#1976d2';
    
    // Sort rows
    rows.sort((a, b) => {
        const aVal = a.cells[columnIndex].textContent.trim();
        const bVal = b.cells[columnIndex].textContent.trim();
        
        // Handle numeric values
        const aNum = parseFloat(aVal.replace(/[%,]/g, ''));
        const bNum = parseFloat(bVal.replace(/[%,]/g, ''));
        
        if (!isNaN(aNum) && !isNaN(bNum)) {
            return newSort === 'asc' ? aNum - bNum : bNum - aNum;
        }
        
        // Handle string values
        return newSort === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
    });
    
    // Re-append sorted rows
    rows.forEach(row => tbody.appendChild(row));
}