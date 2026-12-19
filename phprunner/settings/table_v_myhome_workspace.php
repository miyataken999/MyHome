<?php
global $runnerTableSettings;
$runnerTableSettings['v_myhome_workspace'] = array(
	'name' => 'v_myhome_workspace',
	'shortName' => 'v_myhome_workspace',
	'pagesByType' => array(
		'add' => array( 
			'add' 
		),
		'export' => array( 
			'export' 
		),
		'import' => array( 
			'import' 
		),
		'list' => array( 
			'list' 
		),
		'print' => array( 
			'print' 
		),
		'search' => array( 
			'search' 
		) 
	),
	'pageTypes' => array(
		'add' => 'add',
		'export' => 'export',
		'import' => 'import',
		'list' => 'list',
		'print' => 'print',
		'search' => 'search' 
	),
	'defaultPages' => array(
		'add' => 'add',
		'export' => 'export',
		'import' => 'import',
		'list' => 'list',
		'print' => 'print',
		'search' => 'search' 
	),
	'afterEditDetails' => 'v_myhome_workspace',
	'afterAddDetail' => 'v_myhome_workspace',
	'detailsBadgeColor' => '008b8b',
	'sql' => 'SELECT
	app_id,
	app_name,
	tab_label,
	owner_name,
	data_table_name,
	status,
	gss_url,
	plugin_html_name,
	linked_jobs_count,
	avg_win_score,
	chat_count,
	updated_at
FROM
	v_myhome_workspace',
	'deviceHideFields' => array(
		'1' => array( 
			 
		),
		'5' => array( 
			 
		) 
	),
	'fields' => array(
		'app_id' => array(
			'name' => 'app_id',
			'goodName' => 'app_id',
			'strField' => 'app_id',
			'index' => 1,
			'type' => 202,
			'sqlExpression' => 'app_id',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'v_myhome_workspace' 
		),
		'app_name' => array(
			'name' => 'app_name',
			'goodName' => 'app_name',
			'strField' => 'app_name',
			'index' => 2,
			'type' => 202,
			'sqlExpression' => 'app_name',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'v_myhome_workspace' 
		),
		'tab_label' => array(
			'name' => 'tab_label',
			'goodName' => 'tab_label',
			'strField' => 'tab_label',
			'index' => 3,
			'type' => 202,
			'sqlExpression' => 'tab_label',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'v_myhome_workspace' 
		),
		'owner_name' => array(
			'name' => 'owner_name',
			'goodName' => 'owner_name',
			'strField' => 'owner_name',
			'index' => 4,
			'type' => 202,
			'sqlExpression' => 'owner_name',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'v_myhome_workspace' 
		),
		'data_table_name' => array(
			'name' => 'data_table_name',
			'goodName' => 'data_table_name',
			'strField' => 'data_table_name',
			'index' => 5,
			'type' => 202,
			'sqlExpression' => 'data_table_name',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'v_myhome_workspace' 
		),
		'status' => array(
			'name' => 'status',
			'goodName' => 'status',
			'strField' => 'status',
			'index' => 6,
			'type' => 202,
			'sqlExpression' => 'status',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'v_myhome_workspace' 
		),
		'gss_url' => array(
			'name' => 'gss_url',
			'goodName' => 'gss_url',
			'strField' => 'gss_url',
			'index' => 7,
			'type' => 202,
			'sqlExpression' => 'gss_url',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'v_myhome_workspace' 
		),
		'plugin_html_name' => array(
			'name' => 'plugin_html_name',
			'goodName' => 'plugin_html_name',
			'strField' => 'plugin_html_name',
			'index' => 8,
			'type' => 202,
			'sqlExpression' => 'plugin_html_name',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'v_myhome_workspace' 
		),
		'linked_jobs_count' => array(
			'name' => 'linked_jobs_count',
			'goodName' => 'linked_jobs_count',
			'strField' => 'linked_jobs_count',
			'index' => 9,
			'type' => 202,
			'sqlExpression' => 'linked_jobs_count',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'v_myhome_workspace' 
		),
		'avg_win_score' => array(
			'name' => 'avg_win_score',
			'goodName' => 'avg_win_score',
			'strField' => 'avg_win_score',
			'index' => 10,
			'type' => 202,
			'sqlExpression' => 'avg_win_score',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'v_myhome_workspace' 
		),
		'chat_count' => array(
			'name' => 'chat_count',
			'goodName' => 'chat_count',
			'strField' => 'chat_count',
			'index' => 11,
			'type' => 202,
			'sqlExpression' => 'chat_count',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'v_myhome_workspace' 
		),
		'updated_at' => array(
			'name' => 'updated_at',
			'goodName' => 'updated_at',
			'strField' => 'updated_at',
			'index' => 12,
			'type' => 202,
			'sqlExpression' => 'updated_at',
			'viewFormats' => array(
				'view' => array(
					 
				) 
			),
			'editFormats' => array(
				'edit' => array(
					 
				) 
			),
			'tableName' => 'v_myhome_workspace' 
		) 
	),
	'query' => array(
		'sql' => 'SELECT
	app_id,
	app_name,
	tab_label,
	owner_name,
	data_table_name,
	status,
	gss_url,
	plugin_html_name,
	linked_jobs_count,
	avg_win_score,
	chat_count,
	updated_at
FROM
	v_myhome_workspace',
		'parsed' => true,
		'type' => 'SQLQuery',
		'fieldList' => array( 
			array(
				'sql' => 'app_id',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'v_myhome_workspace',
					'name' => 'app_id' 
				),
				'encrypted' => false,
				'columnName' => 'app_id' 
			),
			array(
				'sql' => 'app_name',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'v_myhome_workspace',
					'name' => 'app_name' 
				),
				'encrypted' => false,
				'columnName' => 'app_name' 
			),
			array(
				'sql' => 'tab_label',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'v_myhome_workspace',
					'name' => 'tab_label' 
				),
				'encrypted' => false,
				'columnName' => 'tab_label' 
			),
			array(
				'sql' => 'owner_name',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'v_myhome_workspace',
					'name' => 'owner_name' 
				),
				'encrypted' => false,
				'columnName' => 'owner_name' 
			),
			array(
				'sql' => 'data_table_name',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'v_myhome_workspace',
					'name' => 'data_table_name' 
				),
				'encrypted' => false,
				'columnName' => 'data_table_name' 
			),
			array(
				'sql' => 'status',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'v_myhome_workspace',
					'name' => 'status' 
				),
				'encrypted' => false,
				'columnName' => 'status' 
			),
			array(
				'sql' => 'gss_url',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'v_myhome_workspace',
					'name' => 'gss_url' 
				),
				'encrypted' => false,
				'columnName' => 'gss_url' 
			),
			array(
				'sql' => 'plugin_html_name',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'v_myhome_workspace',
					'name' => 'plugin_html_name' 
				),
				'encrypted' => false,
				'columnName' => 'plugin_html_name' 
			),
			array(
				'sql' => 'linked_jobs_count',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'v_myhome_workspace',
					'name' => 'linked_jobs_count' 
				),
				'encrypted' => false,
				'columnName' => 'linked_jobs_count' 
			),
			array(
				'sql' => 'avg_win_score',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'v_myhome_workspace',
					'name' => 'avg_win_score' 
				),
				'encrypted' => false,
				'columnName' => 'avg_win_score' 
			),
			array(
				'sql' => 'chat_count',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'v_myhome_workspace',
					'name' => 'chat_count' 
				),
				'encrypted' => false,
				'columnName' => 'chat_count' 
			),
			array(
				'sql' => 'updated_at',
				'parsed' => true,
				'type' => 'FieldListItem',
				'alias' => '',
				'expression' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'SQLField',
					'table' => 'v_myhome_workspace',
					'name' => 'updated_at' 
				),
				'encrypted' => false,
				'columnName' => 'updated_at' 
			) 
		),
		'fromList' => array( 
			array(
				'sql' => 'v_myhome_workspace',
				'parsed' => true,
				'type' => 'FromListItem',
				'table' => array(
					'sql' => 'v_myhome_workspace',
					'parsed' => true,
					'type' => 'SQLTable',
					'columns' => array( 
						'app_id',
						'app_name',
						'tab_label',
						'owner_name',
						'data_table_name',
						'status',
						'gss_url',
						'plugin_html_name',
						'linked_jobs_count',
						'avg_win_score',
						'chat_count',
						'updated_at' 
					),
					'name' => 'v_myhome_workspace' 
				),
				'joinOn' => array(
					'sql' => '',
					'parsed' => false,
					'type' => 'LogicalExpression',
					'contained' => array( 
						 
					),
					'unionType' => 0,
					'column' => null 
				),
				'joinList' => array(
					'sql' => '',
					'parsed' => true,
					'type' => 'JoinOn',
					'field1' => array( 
						 
					),
					'field2' => array( 
						 
					) 
				),
				'link' => 0 
			) 
		),
		'where' => array(
			'sql' => '',
			'parsed' => false,
			'type' => 'LogicalExpression',
			'contained' => array( 
				 
			),
			'unionType' => 0,
			'column' => null 
		),
		'groupBy' => array( 
			 
		),
		'having' => array(
			'sql' => '',
			'parsed' => false,
			'type' => 'LogicalExpression',
			'contained' => array( 
				 
			),
			'unionType' => 0,
			'column' => null 
		),
		'orderBy' => array( 
			 
		),
		'colsIndex' => array( 
			array(
				'fieldIndex' => 0,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 1,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 2,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 3,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 4,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 5,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 6,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 7,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 8,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 9,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 10,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			),
			array(
				'fieldIndex' => 11,
				'orderByIndex' => -1,
				'groupByIndex' => -1,
				'whereIndex' => -1,
				'havingIndex' => -1 
			) 
		),
		'headSql' => 'SELECT',
		'fieldListSql' => 'app_id,
	app_name,
	tab_label,
	owner_name,
	data_table_name,
	status,
	gss_url,
	plugin_html_name,
	linked_jobs_count,
	avg_win_score,
	chat_count,
	updated_at',
		'fromListSql' => 'FROM
	v_myhome_workspace',
		'orderBySql' => '',
		'tailSql' => '' 
	),
	'originalTable' => 'v_myhome_workspace',
	'originalPagesByType' => array(
		'add' => array( 
			'add' 
		),
		'export' => array( 
			'export' 
		),
		'import' => array( 
			'import' 
		),
		'list' => array( 
			'list' 
		),
		'print' => array( 
			'print' 
		),
		'search' => array( 
			'search' 
		) 
	),
	'originalPageTypes' => array(
		'add' => 'add',
		'export' => 'export',
		'import' => 'import',
		'list' => 'list',
		'print' => 'print',
		'search' => 'search' 
	),
	'originalDefaultPages' => array(
		'add' => 'add',
		'export' => 'export',
		'import' => 'import',
		'list' => 'list',
		'print' => 'print',
		'search' => 'search' 
	),
	'searchSettings' => array(
		'caseSensitiveSearch' => false,
		'searchableFields' => array( 
			'app_id',
			'app_name',
			'tab_label',
			'owner_name',
			'data_table_name',
			'status',
			'gss_url',
			'plugin_html_name',
			'linked_jobs_count',
			'avg_win_score',
			'chat_count',
			'updated_at' 
		),
		'searchSuggest' => true,
		'highlightSearchResults' => true,
		'hideDataUntilSearch' => false,
		'hideFilterUntilSearch' => false,
		'googleLikeSearchFields' => array( 
			'app_id',
			'app_name',
			'tab_label',
			'owner_name',
			'data_table_name',
			'status',
			'gss_url',
			'plugin_html_name',
			'linked_jobs_count',
			'avg_win_score',
			'chat_count',
			'updated_at' 
		) 
	),
	'connId' => 'conn3',
	'clickActions' => array(
		'row' => array(
			'action' => 'noaction' 
		),
		'fields' => array(
			 
		) 
	),
	'geoCoding' => array(
		'enabled' => false,
		'latField' => '',
		'lonField' => '',
		'addressFields' => array( 
			 
		) 
	),
	'whereTabs' => array( 
		 
	),
	'labels' => array(
		 
	),
	'chartSettings' => array(
		 
	),
	'dataSourceOperations' => array(
		 
	),
	'calendarSettings' => array(
		'categoryColors' => array( 
			 
		) 
	),
	'ganttSettings' => array(
		'categoryColors' => array( 
			 
		) 
	) 
);

global $runnerTableLabels;
if( mlang_getcurrentlang() === 'English' ) {
	$runnerTableLabels['v_myhome_workspace'] = array(
	'tableCaption' => 'V Myhome Workspace',
	'fieldLabels' => array(
		'app_id' => 'App Id',
		'app_name' => 'App Name',
		'tab_label' => 'Tab Label',
		'owner_name' => 'Owner Name',
		'data_table_name' => 'Data Table Name',
		'status' => 'Status',
		'gss_url' => 'Gss Url',
		'plugin_html_name' => 'Plugin Html Name',
		'linked_jobs_count' => 'Linked Jobs Count',
		'avg_win_score' => 'Avg Win Score',
		'chat_count' => 'Chat Count',
		'updated_at' => 'Updated At' 
	),
	'fieldTooltips' => array(
		'app_id' => '',
		'app_name' => '',
		'tab_label' => '',
		'owner_name' => '',
		'data_table_name' => '',
		'status' => '',
		'gss_url' => '',
		'plugin_html_name' => '',
		'linked_jobs_count' => '',
		'avg_win_score' => '',
		'chat_count' => '',
		'updated_at' => '' 
	),
	'fieldPlaceholders' => array(
		'app_id' => '',
		'app_name' => '',
		'tab_label' => '',
		'owner_name' => '',
		'data_table_name' => '',
		'status' => '',
		'gss_url' => '',
		'plugin_html_name' => '',
		'linked_jobs_count' => '',
		'avg_win_score' => '',
		'chat_count' => '',
		'updated_at' => '' 
	),
	'pageTitles' => array(
		 
	) 
);
}
?>