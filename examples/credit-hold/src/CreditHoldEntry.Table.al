/// <summary>
/// One row each time posting is blocked for a customer over their credit limit.
/// </summary>
table 50100 "Credit Hold Entry"
{
    Caption = 'Credit Hold Entry';
    DataClassification = CustomerContent;

    fields
    {
        field(1; "Entry No."; Integer) { AutoIncrement = true; }
        field(2; "Customer No."; Code[20]) { TableRelation = Customer; }
        field(3; "Document Type"; Enum "Sales Document Type") { }
        field(4; "Document No."; Code[20]) { }
        field(5; "Balance (LCY)"; Decimal) { }
        field(6; "Credit Limit (LCY)"; Decimal) { }
        field(7; "Order Amount (LCY)"; Decimal) { }
        field(8; Released; Boolean) { }
        field(9; "Released By"; Code[50]) { }
    }

    keys
    {
        key(PK; "Entry No.") { Clustered = true; }
        key(Customer; "Customer No.", Released) { }
    }
}
