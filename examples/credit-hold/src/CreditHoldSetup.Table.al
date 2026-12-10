/// <summary>
/// Turns the credit hold on or off and sets the tolerance over the credit limit.
/// </summary>
table 50101 "Credit Hold Setup"
{
    Caption = 'Credit Hold Setup';
    DataClassification = CustomerContent;

    fields
    {
        field(1; "Primary Key"; Code[10]) { }
        field(2; Enabled; Boolean) { }
        field(3; "Tolerance %"; Decimal) { MinValue = 0; }
    }

    keys
    {
        key(PK; "Primary Key") { Clustered = true; }
    }
}
